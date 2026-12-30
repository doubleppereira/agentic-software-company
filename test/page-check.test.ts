import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkPage, SECURITY_POLICY } from "../src/page/check.ts";
import { readVocabulary } from "../src/page/vocabulary.ts";

const css = `
  /* .commented
     .out */
  .late[data-tone="risk"], .quoted[data-note="a .inner b"] { color: red }
  .cover { margin: 0.5rem }
  .checks > li[data-state="pass"]::before { content: ".fake" }
  .checks > li[data-state="fail"] { color: red }
  .company:has([value="m"]:checked) [data-from~="m"] { opacity: 1 }
`;

const page = ({ head = "", body = "<h1>Plan</h1>", lang = ' lang="en"', title = "Plan", policy = SECURITY_POLICY } = {}) =>
  `<!doctype html>
<html${lang}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<title>${title}</title>
<link rel="stylesheet" href="page-kit/fonts.css">
<link rel="stylesheet" href="page-kit/page.css">
<script src="page-kit/page.js" defer></script>
${head}</head>
<body>
${body}
</body>
</html>`;

const files: Readonly<Record<string, string>> = { "guide.html": '<h2 id="setup">Setup</h2>', "shot.png": "", "my file.html": "" };

const problems = (html: string) =>
  checkPage(html, { vocabulary: readVocabulary(css), readLinked: (path) => files[path] }).map(({ message }) => message);

const problemsIn = (body: string) => problems(page({ body: `<h1>Plan</h1>\n${body}` }));

const accepts = (name: string, body: string) => it(name, () => assert.deepEqual(problemsIn(body), []));
const rejects = (name: string, body: string, expected: RegExp) =>
  it(name, () => {
    const found = problemsIn(body);
    assert.equal(found.length, 1, found.join("\n") || "no problem found");
    assert.match(found[0] ?? "", expected);
  });

describe("a page people can open anywhere", () => {
  it("passes when it is complete", () => assert.deepEqual(problems(page()), []));

  const incomplete: ReadonlyArray<readonly [string, string, RegExp]> = [
    ["without a doctype", page().replace("<!doctype html>\n", ""), /doctype/],
    ["without a language", page({ lang: "" }), /lang/],
    ["with an empty title", page({ title: " " }), /title/],
    ["without a title", page().replace("<title>Plan</title>", ""), /title/],
    ["without a viewport", page().replace(/<meta name="viewport".*>\n/, ""), /viewport/],
    ["with a weaker security policy", page({ policy: "default-src *" }), /Content-Security-Policy/],
    ["without a security policy", page().replace(/<meta http-equiv.*>\n/, ""), /Content-Security-Policy/],
    ["without the kit styles", page().replace(/<link .*page\.css">\n/, ""), /page-kit\/page\.css/],
    ["without the kit fonts", page().replace(/<link .*fonts\.css">\n/, ""), /page-kit\/fonts\.css/],
    ["without the kit script", page().replace(/<script .*<\/script>\n/, ""), /page-kit\/page\.js/],
    ["without a main heading", page({ body: "<p>Hi</p>" }), /one <h1>/],
    ["with two main headings", page({ body: "<h1>A</h1><h1>B</h1>" }), /one <h1>/],
  ];
  it("allows nothing from the network and no code of its own", () => {
    assert.equal(
      SECURITY_POLICY,
      "default-src 'none'; style-src 'self'; script-src 'self'; font-src data:; img-src 'self' data:; base-uri 'none'; form-action 'none'",
    );
  });
  it("is refused when text comes before the doctype", () => assert.match(problems(`x${page()}`).join(), /doctype/));
  it("may sit deeper than its kit", () => {
    assert.deepEqual(problems(page().replaceAll('"page-kit/', '"../page-kit/')), []);
  });
  it("is refused without any markup", () => assert.ok(problems("").length > 5));

  incomplete.forEach(([name, html, expected]) =>
    it(`is refused ${name}`, () => {
      const found = problems(html);
      assert.equal(found.length, 1, found.join("\n") || "no problem found");
      assert.match(found[0] ?? "", expected);
    }),
  );
});

describe("text copied from a ticket", () => {
  rejects("cannot bring a script", "<script>steal()</script>", /<script>/);
  rejects("cannot bring a remote script", '<script src="https://evil.test/x.js"></script>', /<script>/);
  rejects("cannot bring an event handler", '<img alt="" src="shot.png" onerror="steal()">', /onerror/);
  rejects("cannot bring an unquoted event handler", '<img alt="" src="shot.png" OnError=steal()>', /onerror/);
  rejects("cannot bring a frame", "<iframe></iframe>", /<iframe>/);
  rejects("cannot bring a form", "<form></form>", /<form>/);
  rejects("cannot bring a base address", '<base href="/">', /<base>/);
  rejects("cannot bring a script link", '<a href=" JavaScript:steal()">x</a>', /javascript/i);
  rejects("cannot bring a data link", '<a href="data:text/html,x">x</a>', /data:/i);
  rejects("cannot load a remote picture", '<img alt="" src="https://evil.test/p.png">', /remote/);
  rejects("cannot load a protocol-relative picture", '<img alt="" src="//evil.test/p.png">', /remote/);
  rejects("cannot load a remote style", '<link rel="stylesheet" href="https://evil.test/x.css">', /<link>/);
  rejects("cannot load a style that poses as the kit", '<link rel="stylesheet" href="https://evil.test/page-kit/page.css">', /<link>/);
  rejects("cannot load a script that poses as the kit", '<script src="//evil.test/page-kit/page.js"></script>', /<script>/);
  rejects("cannot load a script that extends the kit's name", '<script src="page-kit/page.js.txt"></script>', /<script>/);
  accepts("can have its own icon", '<link rel="icon" href="shot.png">');
  rejects("cannot use an icon that is missing", '<link rel="icon" href="gone.svg">', /gone\.svg does not exist/);
  rejects("cannot load a remote icon", '<link rel="icon" href="https://evil.test/i.svg">', /remote files are not allowed/);
  rejects("cannot load a style that poses as an icon", '<link rel="icon stylesheet" href="shot.png">', /<link>/);
  rejects("cannot load a style without an address", "<link>", /<link>/);
  rejects("cannot load an unsafe remote picture", '<img alt="" src="http://evil.test/p.png">', /remote/);
  rejects("cannot hide a script link in a drawing", '<svg aria-hidden="true"><a xlink:href="javascript:steal()"></a></svg>', /javascript/);
  rejects("cannot hide a handler behind single quotes", "<img alt='a > b' src='shot.png' onload='steal()'>", /onload/);
  rejects("shows only the start of a long unsafe link", `<a href="data:${"x".repeat(80)}">x</a>`, /^unsafe link: data:x{35}$/);
  accepts("may mention data: inside a web address", '<a href="https://example.com/?q=data:x">x</a>');
  it("is noticed when a comment never ends and hides the rest", () => {
    assert.deepEqual(problemsIn("<!-- <script>x</script>"), ["<html> is never closed", "<body> is never closed"]);
  });
  accepts("is harmless once escaped", "<p>&lt;script&gt;steal()&lt;/script&gt;</p>");
  accepts("is harmless in a comment", "<!-- <script>x</script> -->");
  accepts("may compare numbers", "<p>1 < 2 and 3 > 2</p>");
});

describe("one look everywhere", () => {
  rejects("has no inline style", '<p style="color:red">x</p>', /style/);
  rejects("has no style block", "<style>p{}</style>", /<style>/);
  rejects("knows its class names", '<p class="cover coverr">x</p>', /coverr/);
  rejects("ignores class-like text in the kit", '<p class="fake">x</p>', /fake/);
  rejects("ignores commented names in the kit", '<p class="out">x</p>', /out/);
  rejects("ignores names inside quoted values", '<p class="inner">x</p>', /inner/);
  accepts("takes several classes and any spacing", '<p class="cover  late" data-tone="risk">x</p>');
  accepts("reads single and missing quotes", "<p class='cover late' data-tone=risk>x</p>");
  rejects("knows its states", '<ul class="checks"><li data-state="passed">x</li></ul>', /passed.*pass, fail/);
  accepts("allows every listed state", '<ul class="checks"><li data-state="pass">x</li><li data-state="fail">x</li></ul>');
  rejects("knows each word of a list value", '<p data-from="m xl">x</p>', /xl/);
  accepts("leaves unknown data attributes alone", '<p data-mine="x">x</p>');
});

describe("structure a reader can follow", () => {
  rejects("skips no heading level", '<h2 id="a">A</h2><h4>B</h4>', /h4.*h2/);
  accepts("may go back up", '<h2 id="a">A</h2><h3>B</h3><h2 id="b">C</h2>');
  rejects("gives each section heading an id", "<h2>A</h2>", /<h2>.*id/);
  rejects("uses an id once", '<h2 id="a">A</h2><p id="a">B</p>', /"a".*twice/);
  rejects("closes what it opens", "<section><p>x</p>", /<section>.*never closed/);
  rejects("closes in order", "<p><b>x</p>", /<b>.*never closed/);
  rejects("closes nothing extra", "<p>x</p></div>", /<\/div>/);
  accepts("allows elements without an end", '<p>a<br>b<img alt="" src="shot.png"></p><hr>');
  accepts("allows self-closed drawing parts", '<svg aria-hidden="true"><path d="M0 0"/></svg>');
  rejects("describes pictures", '<img src="shot.png">', /alt/);
  rejects("describes drawings", "<svg></svg>", /svg/);
  rejects("asks a drawing for its name", '<svg role="img"></svg>', /aria-label/);
  rejects("asks a named drawing for its role", '<svg aria-label="Flow"></svg>', /role/);
  accepts("takes a drawing with a name", '<svg role="img" aria-label="Flow"></svg>');
  rejects("heads each table", "<table><tbody><tr><td>x</td></tr></tbody></table>", /<table>.*<thead>/);
  accepts("takes a table with a head", "<table><thead><tr><th>A</th></tr></thead><tbody><tr><td>x</td></tr></tbody></table>");
  rejects(
    "heads the second table too",
    "<table><thead><tr><th>A</th></tr></thead></table><table><tbody><tr><td>x</td></tr></tbody></table>",
    /<table>.*<thead>/,
  );
  accepts("takes a table head with attributes", '<table><thead class="late"><tr><th>A</th></tr></thead></table>');
  rejects("leaves no blank to fill in", "<p>{{title}}</p>", /\{\{title\}\}/);
});

describe("links", () => {
  rejects("to a missing section", '<a href="#nope">x</a>', /#nope/);
  accepts("to a section on this page", '<h2 id="a">A</h2><a href="#a">x</a>');
  accepts("to the top", '<a href="#">x</a>');
  rejects("to a missing page", '<a href="gone.html">x</a>', /gone\.html/);
  accepts("to a page beside it", '<a href="guide.html">x</a>');
  accepts("to a section of another page", '<a href="guide.html#setup">x</a>');
  rejects("to a missing section of another page", '<a href="guide.html#nope">x</a>', /guide\.html#nope/);
  rejects("to a missing picture", '<img alt="" src="gone.png">', /gone\.png/);
  accepts("to a name with a space", '<a href="my%20file.html">x</a>');
  accepts("to a page with a query", '<a href="guide.html?tab=1#setup">x</a>');
  rejects("with a broken escape", '<a href="50%.html">x</a>', /50%\.html/);
  accepts("to the web", '<a href="https://example.com/x">x</a>');
  accepts("to an address", '<a href="mailto:a@example.com">x</a>');
});

describe("a report the writer can act on", () => {
  it("names the line", () => {
    const [first] = checkPage(page({ body: '<h1>Plan</h1>\n<p class="nope">x</p>' }), {
      vocabulary: readVocabulary(css),
      readLinked: () => undefined,
    });
    assert.equal(first?.line, 14);
  });
  it("lists problems from top to bottom", () => {
    const lines = checkPage(page({ body: '<h1>Plan</h1>\n<section>\n<p class="nope">x</p>\n<h2>A</h2>' }), {
      vocabulary: readVocabulary(css),
      readLinked: () => undefined,
    }).map(({ line }) => line);
    assert.deepEqual(lines, [14, 15, 16]);
  });
});
