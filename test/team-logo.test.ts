import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { readTags } from "../src/page/html.ts";

const root = join(import.meta.dirname, "..");
const read = (file: string) => readFileSync(join(root, "docs", "brand", file), "utf8");
const count = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].length;

const TEAM = ["team.svg", "team-dark.svg", "team-name.svg", "team-name-dark.svg"];
const ALL = [...TEAM, "team-icon.svg"];

const letterEdges = (svg: string) =>
  [...svg.matchAll(/translate\((\S+) (\S+)\)" fill="\S+" d="([^"]+)"/g)].flatMap(([, left, top, outline = ""]) =>
    [...outline.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => ({ x: Number(left) + Number(x), y: Number(top) + Number(y) })),
  );

describe("team logo", () => {
  ["team-name.svg", "team-name-dark.svg"].forEach((file) =>
    it(`${file} cuts off no letter`, () => {
      const [, width, height] = (/viewBox="0 0 (\d+) (\d+)"/.exec(read(file)) ?? []).map(Number);
      const edges = letterEdges(read(file));
      assert.ok(edges.length > 100);
      assert.deepEqual(edges.filter(({ x, y }) => x < 0 || y < 0 || x > Number(width) || y > Number(height)), []);
    }),
  );

  TEAM.forEach((file) =>
    it(`${file} shows one Chief and nine specialists`, () => {
      assert.equal(count(read(file), /<g class="chief">/g), 1);
      assert.equal(count(read(file), /<g class="specialist">/g), 9);
    }),
  );

  it("shows the Chief alone in the icon, so it stays readable when tiny", () => {
    assert.equal(count(read("team-icon.svg"), /<g class="chief">/g), 1);
    assert.equal(count(read("team-icon.svg"), /<g class="specialist">/g), 0);
  });

  ALL.forEach((file) => {
    it(`${file} never moves`, () => assert.doesNotMatch(read(file), /<animate|<set|animation|transition|@keyframes/));
    it(`${file} looks the same without our fonts`, () => assert.doesNotMatch(read(file), /<text|font-family/));
    it(`${file} says its name to a screen reader`, () =>
      assert.match(read(file), /role="img" aria-label="Agentic Software Company"/));
  });

  [["team.svg", "team-dark.svg"], ["team-name.svg", "team-name-dark.svg"]].forEach(([light = "", dark = ""]) =>
    it(`${dark} is ${light} in other colours`, () => {
      const drawing = (file: string) => read(file).replaceAll(/fill="#[0-9a-f]{6}"/g, "");
      assert.equal(drawing(light), drawing(dark));
      assert.notEqual(read(light), read(dark));
    }),
  );
});

describe("where the logo shows", () => {
  const tagsOf = (...path: readonly string[]) => readTags(readFileSync(join(root, ...path), "utf8"));
  const brandFiles = (tags: ReturnType<typeof readTags>) =>
    tags
      .flatMap(({ attributes }) => ["src", "srcset", "href"].flatMap((name) => attributes.get(name) ?? []))
      .filter((file) => /^(docs\/)?brand\//.test(file));

  ["index.html", "example-run.html", "components.html"].forEach((page) =>
    it(`${page} shows the Chief in the menu and in the browser tab`, () => {
      const tags = tagsOf("docs", page);
      const icon = tags.find(({ attributes }) => attributes.get("rel") === "icon")?.attributes.get("href");
      const menu = tags.find(({ name }) => name === "img")?.attributes.get("src");
      assert.deepEqual({ icon, menu }, { icon: "brand/team-icon.svg", menu: "brand/team-icon.svg" });
    }),
  );

  it("the first page ends with the whole team", () => {
    const last = tagsOf("docs", "index.html").findLast(({ name }) => name === "img");
    assert.equal(last?.attributes.get("src"), "brand/team-dark.svg");
  });

  it("README opens with the logo as its title, in light and dark, and says the name aloud", () => {
    const tags = tagsOf("README.md");
    assert.deepEqual(brandFiles(tags), ["docs/brand/team-name-dark.svg", "docs/brand/team-name.svg"]);
    assert.equal(tags[0]?.name, "h1");
    assert.equal(tags.find(({ name }) => name === "img")?.attributes.get("alt"), "Agentic Software Company");
  });

  it("only team logo files are used, and each one exists", () => {
    const used = [
      ...brandFiles(tagsOf("README.md")).map((file) => join(root, file)),
      ...["index.html", "example-run.html", "components.html"].flatMap((page) =>
        brandFiles(tagsOf("docs", page)).map((file) => join(root, "docs", file)),
      ),
    ];
    assert.deepEqual(used.filter((file) => !/\/team[\w-]*\.svg$/.test(file) || !existsSync(file)), []);
  });
});
