import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { SECURITY_POLICY } from "../src/page/check.ts";

const command = join(import.meta.dirname, "..", "bin", "agent-company-page");

const html = (body: string, kit = "page-kit") => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${SECURITY_POLICY}">
<title>Plan</title>
<link rel="stylesheet" href="${kit}/fonts.css">
<link rel="stylesheet" href="${kit}/page.css">
<script src="${kit}/page.js" defer></script>
</head>
<body>
<main>
<h1>Plan</h1>
${body}
</main>
</body>
</html>
`;

const project = (pages: Readonly<Record<string, string>>) => {
  const root = mkdtempSync(join(tmpdir(), "page-"));
  Object.entries(pages).forEach(([path, content]) => {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), content);
  });
  const run = (...args: readonly string[]) => {
    const { status, stdout, stderr } = spawnSync(command, args, { cwd: root, encoding: "utf8" });
    return { status, stdout, stderr };
  };
  return { root, run, read: (path: string) => readFileSync(join(root, path), "utf8") };
};

describe("agent-company-page", () => {
  it("puts the kit where the page looks for it", () => {
    const { root, run } = project({ "runs/plan.html": html("<p>x</p>", "../page-kit") });
    assert.deepEqual(run("runs/plan.html"), { status: 0, stdout: "runs/plan.html: ok\n", stderr: "" });
    ["fonts.css", "page.css", "page.js", "FONT-LICENSES.txt"].forEach((file) => assert.ok(existsSync(join(root, "page-kit", file))));
  });
  it("refreshes an outdated kit and leaves a current one untouched", () => {
    const { root, run, read } = project({ "plan.html": html("<p>x</p>"), "page-kit/page.css": "old" });
    run("plan.html");
    assert.match(read("page-kit/page.css"), /\.cover/);
    const past = new Date(1_000_000);
    utimesSync(join(root, "page-kit/page.css"), past, past);
    run("plan.html");
    assert.equal(statSync(join(root, "page-kit/page.css")).mtimeMs, past.getTime());
  });
  it("names file, line and problem, and fails", () => {
    const { run } = project({ "plan.html": html('<p class="nope">x</p>') });
    assert.deepEqual(run("plan.html"), { status: 1, stdout: "", stderr: 'plan.html:15: the kit has no class "nope"\n' });
  });
  it("checks every page it is given", () => {
    const { run } = project({ "a.html": html("<p>x</p>"), "b.html": html("<h3>x</h3><h5>y</h5>"), "c.html": html("<b>x") });
    const { status, stdout, stderr } = run("a.html", "b.html", "c.html");
    assert.deepEqual([status, stdout], [1, "a.html: ok\n"]);
    assert.match(stderr, /^b\.html:.*(\n.*)*^c\.html:/m);
  });
  it("follows links to other pages", () => {
    const { run } = project({ "a.html": html('<a href="b.html#s">x</a>'), "b.html": html('<h2 id="s">S</h2>') });
    assert.equal(run("a.html").status, 0);
  });
  it("reports a missing page", () => {
    assert.deepEqual(project({}).run("gone.html"), { status: 1, stdout: "", stderr: "gone.html: cannot read it\n" });
  });
  it("puts no kit in a folder of another name", () => {
    const { root, run } = project({ "runs/plan.html": html("<p>x</p>", "../elsewhere") });
    assert.equal(run("runs/plan.html").status, 1);
    assert.equal(existsSync(join(root, "elsewhere")), false);
  });
  it("explains itself without arguments", () => {
    const { status, stderr } = project({}).run();
    assert.equal(status, 2);
    assert.match(stderr, /Usage: agent-company-page/);
  });
});

describe("a project's own brand", () => {
  const branded = html('<p class="ours">x</p>').replace("<script", '<link rel="stylesheet" href="page-kit/brand.css">\n<script');
  const brand = ":root { --field: #123456 } .ours { color: red }";

  it("adds to the kit and survives its updates", () => {
    const { run, read } = project({ "plan.html": branded, "page-kit/brand.css": brand });
    assert.deepEqual(run("plan.html"), { status: 0, stdout: "plan.html: ok\n", stderr: "" });
    assert.equal(read("page-kit/brand.css"), brand);
  });
  it("must exist once a page asks for it", () => {
    const { status, stderr } = project({ "plan.html": branded.replace(' class="ours"', "") }).run("plan.html");
    assert.deepEqual([status, stderr], [1, "plan.html:10: page-kit/brand.css does not exist\n"]);
  });
  it("travels with a single file, after the kit so it wins", () => {
    const { run, read } = project({ "plan.html": branded, "page-kit/brand.css": brand });
    assert.equal(run("--single", "plan.html", "out.html").status, 0);
    const output = read("out.html");
    const styles = [...output.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(([, content = ""]) => content);
    assert.equal(styles.at(-1), brand);
    const policy = /http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(output)?.[1] ?? "";
    styles.forEach((content) => assert.ok(policy.includes(createHash("sha256").update(content).digest("base64"))));
    assert.doesNotMatch(output, /<link /);
  });
});

describe("agent-company-page --single", () => {
  it("carries the page's icon", () => {
    const icon = "<svg xmlns='http://www.w3.org/2000/svg'/>";
    const page = html("<p>x</p>").replace("<script", '<link rel="icon" href="brand/icon.svg" type="image/svg+xml">\n<script');
    const { run, read } = project({ "plan.html": page, "brand/icon.svg": icon });
    assert.equal(run("--single", "plan.html", "out.html").status, 0);
    const output = read("out.html") ?? "";
    assert.ok(output.includes(`<link rel="icon" href="data:image/svg+xml;base64,${Buffer.from(icon).toString("base64")}">`));
    assert.equal(output.includes("brand/icon.svg"), false);
    assert.equal(output.match(/<style>/g)?.length, 2);
  });

  [
    '<link href="i.svg" rel="icon">',
    "<link rel='icon' href='i.svg'>",
    '<link sizes="any" rel="icon" type="image/svg+xml" href="i.svg">',
    "<link rel=icon href=i.svg>",
    '<link\nrel="icon"\nhref="i.svg">',
    '<LINK REL="icon" HREF="i.svg">',
  ].forEach((link) =>
    it(`carries the icon in ${link.replaceAll("\n", " ")}`, () => {
      const { run, read } = project({ "plan.html": html("<p>x</p>").replace("<script", `${link}\n<script`), "i.svg": "<svg/>" });
      assert.equal(run("--single", "plan.html", "out.html").status, 0);
      const output = read("out.html") ?? "";
      assert.match(output, /<link [^>]*href=["']data:image\/svg\+xml;base64,PHN2Zy8\+["']/);
      assert.equal(output.match(/<style>/g)?.length, 2);
    }),
  );

  it("carries a style however its link is written", () => {
    const page = html("<p>x</p>").replace('<link rel="stylesheet" href="page-kit/page.css">', "<link\nrel='stylesheet' href='page-kit/page.css'>");
    const { run, read } = project({ "plan.html": page });
    assert.equal(run("--single", "plan.html", "out.html").status, 0);
    assert.equal(read("out.html").match(/<style>/g)?.length, 2);
    assert.doesNotMatch(read("out.html"), /<link/);
  });

  [
    ["shot.2.jpg", "image/jpeg"],
    ["shot.JPEG", "image/jpeg"],
    ["shot.gif", "image/gif"],
    ["shot.webp", "image/webp"],
    ["shot", "application/octet-stream"],
  ].forEach(([file = "", type = ""]) =>
    it(`embeds ${file} as ${type}`, () => {
      const { run, read } = project({ "plan.html": html(`<img alt="" src="${file}">`), [file]: "x" });
      assert.equal(run("--single", "plan.html", "out.html").status, 0);
      assert.ok(read("out.html")?.includes(`src="data:${type};base64,eA=="`));
    }),
  );

  const pixel = "iVBORw0KGgo=";
  const single = () => {
    const shared = project({ "plan.html": html('<img alt="" src="shot.png"><img src=\'my%20shot.svg\' alt=""><p>costs $&amp; $1</p>') });
    writeFileSync(join(shared.root, "shot.png"), Buffer.from(pixel, "base64"));
    writeFileSync(join(shared.root, "my shot.svg"), "<svg/>");
    return { ...shared, result: shared.run("--single", "plan.html", "plan-single.html") };
  };

  it("needs no other file", () => {
    const { result, read } = single();
    assert.deepEqual(result, { status: 0, stdout: "plan-single.html: ok\n", stderr: "" });
    const output = read("plan-single.html");
    assert.doesNotMatch(output, /<link |src=["'](?!data:)/);
    assert.match(output, new RegExp(`src="data:image/png;base64,${pixel}"`));
    assert.ok(output.includes(`src="data:image/svg+xml;base64,${Buffer.from("<svg/>").toString("base64")}"`));
    assert.match(output, /costs \$&amp; \$1/);
  });
  it("still refuses any script or style but its own", () => {
    const output = single().read("plan-single.html");
    const hash = (tag: string) =>
      [...output.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "g"))]
        .map(([, content = ""]) => `'sha256-${createHash("sha256").update(content).digest("base64")}'`)
        .join(" ");
    const policy = /http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(output)?.[1] ?? "";
    assert.ok(policy.includes(`style-src ${hash("style")};`));
    assert.ok(policy.includes(`script-src ${hash("script")};`));
    assert.doesNotMatch(policy, /unsafe|'self'/);
  });
  it("runs its script after the page exists", () => {
    assert.match(single().read("plan-single.html"), /<\/main>\n<script>[\s\S]*<\/script>\n<\/body>/);
  });
  it("writes nothing when the page has a problem", () => {
    const { root, run } = project({ "plan.html": html("<b>x") });
    assert.equal(run("--single", "plan.html", "out.html").status, 1);
    assert.equal(existsSync(join(root, "out.html")), false);
  });
  it("needs both file names", () => {
    assert.equal(project({ "plan.html": html("<p>x</p>") }).run("--single", "plan.html").status, 2);
  });
  it("does not overwrite its source", () => {
    const { run, read } = project({ "plan.html": html("<p>x</p>") });
    assert.equal(run("--single", "plan.html", "./plan.html").status, 2);
    assert.match(read("plan.html"), /<link /);
  });
});
