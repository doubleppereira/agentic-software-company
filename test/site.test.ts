import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { gzipSync } from "node:zlib";
import { bundleSite } from "../site/bundle.ts";
import { slimShader } from "../site/slim.ts";
import { CAST } from "../site/cast.ts";
import { checkPage } from "../src/page/check.ts";
import { readTags } from "../src/page/html.ts";
import { readVocabulary } from "../src/page/vocabulary.ts";

const docs = join(import.meta.dirname, "..", "docs");
const page = readFileSync(join(docs, "index.html"), "utf8");
const OWN_FILES = /<(?:link|script)[^>]*"home\/home\.(?:css|js)"[^>]*>(?:<\/script>)?\n?/g;

describe("first page", () => {
  it("follows every rule for our pages, apart from its own style and script", () => {
    assert.equal([...page.matchAll(OWN_FILES)].length, 2);
    const readLinked = (path: string) => (existsSync(join(docs, path)) ? readFileSync(join(docs, path), "utf8") : undefined);
    const vocabulary = readVocabulary(readFileSync(join(docs, "page-kit", "page.css"), "utf8"));
    assert.deepEqual(checkPage(page.replaceAll(OWN_FILES, ""), { vocabulary, readLinked }), []);
  });

  it("names the cast in the order the scene uses", () => {
    const names = [...page.matchAll(/<li data-job="\w+" data-from="[^"]*">([^<]+)<\/li>/g)].map(([, name]) => name);
    assert.deepEqual(names, CAST.map(({ name }) => name));
  });

  it("tells the whole story in text, for people who never see the scene", () => {
    const scenes = readTags(page).filter(({ attributes }) => attributes.has("data-scene"));
    assert.equal(scenes.length, 6);
  });

  it("ships the scripts that their source builds", async () => {
    const built = await bundleSite();
    assert.deepEqual(built.map(({ name }) => name), ["home.js", "scene.js"]);
    built.forEach(({ name, text }) => assert.equal(readFileSync(join(docs, "home", name), "utf8"), text, `${name}: run npm run site`));
  });

  it("credits the code it contains", () => {
    const licences = readFileSync(join(docs, "home", "LICENSES.txt"), "utf8");
    ["three.js authors", "MotionSites", "Permission is hereby granted"].forEach((words) => assert.ok(licences.includes(words), words));
  });

  it("strips what a shader does not need, and nothing it does", () => {
    const shader = "export default /* glsl */`\n\t#ifdef USE_MAP // why\n\n\t\t/* long\n\t\tstory */\n\t\tfloat half = 1.0 / 2.0;\n\t#endif\n`;";
    assert.equal(slimShader(shader), "export default /* glsl */`\n#ifdef USE_MAP\nfloat half = 1.0 / 2.0;\n#endif\n`;");
  });

  it("loads the heavy scene only after the page shows", () => {
    const weight = (...path: readonly string[]) => gzipSync(readFileSync(join(docs, ...path))).length;
    assert.ok(weight("page-kit", "page.js") + weight("home", "home.js") < 4 * 1024);
    const total = weight("page-kit", "page.js") + weight("home", "home.js") + weight("home", "scene.js");
    assert.ok(total < 150 * 1024, `${total} bytes`);
    assert.doesNotMatch(page, /scene\.js/);
  });
});
