import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { CAST } from "../site/cast.ts";
import { readTags } from "../src/page/html.ts";

const root = join(import.meta.dirname, "..");
const read = (...path: readonly string[]) => readFileSync(join(root, ...path), "utf8");
const readme = read("README.md");
const pictures = readTags(readme)
  .filter(({ name }) => name === "img")
  .map(({ attributes }) => ({ file: attributes.get("src") ?? "", alt: attributes.get("alt") }));
const own = pictures.filter(({ file }) => file.startsWith("docs/"));
const sizeOf = (file: string) => statSync(join(root, file)).size;
const fileOf = (name: string) => (name === "Chief of Staff" ? "chief" : name.toLowerCase().replaceAll(" ", "-"));

describe("README", () => {
  it("introduces everyone in the company, with a portrait", () => {
    const people = [...readme.matchAll(/<img src="docs\/pictures\/team-([a-z-]+)\.webp"[^>]*><br>\*\*([^*]+)\*\*/g)].map(([, file, name]) => ({ file, name }));
    assert.deepEqual(people, CAST.map(({ name }) => ({ file: fileOf(name), name })));
  });

  it("tells the story in four pictures", () => {
    const steps = own.map(({ file }) => file).filter((file) => file.includes("/step-"));
    assert.deepEqual(steps, ["ask", "wake", "check", "ship"].map((step) => `docs/pictures/step-${step}.webp`));
  });

  it("describes every picture, or marks it as decoration", () => {
    pictures.forEach(({ file, alt }) => assert.ok(alt !== undefined && (alt !== "" || file.includes("/team-")), file));
  });

  it("stays light, because every install downloads it", () => {
    assert.ok(own.every(({ file }) => sizeOf(file) < 250_000));
    assert.ok(own.reduce((total, { file }) => total + sizeOf(file), 0) < 500_000);
  });

  it("links only to sections the website has", () => {
    const ids = new Set(readTags(read("docs", "index.html")).map(({ attributes }) => attributes.get("id")));
    const targets = [...readme.matchAll(/agentic-software-company\/#([a-z-]+)/g)].map(([, id]) => id);
    assert.ok(targets.length > 0);
    assert.deepEqual(targets.filter((id) => !ids.has(id)), []);
  });
});

describe("description", () => {
  it("is the same everywhere, and fits GitHub's limit", () => {
    const [description, plugin] = [["package.json"], [".claude-plugin", "plugin.json"]].map((path) => JSON.parse(read(...path)).description);
    assert.equal(plugin, description);
    assert.ok(description.length > 200 && description.length <= 350, String(description.length));
  });
});
