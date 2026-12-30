import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { checkPage } from "../src/page/check.ts";
import { readTags } from "../src/page/html.ts";
import { readVocabulary } from "../src/page/vocabulary.ts";

const root = join(import.meta.dirname, "..");
const read = (...path: readonly string[]) => readFileSync(join(root, ...path), "utf8");
const readIfPresent = (path: string) => {
  if (path.includes("page-kit")) return "";
  return existsSync(path) ? readFileSync(path, "utf8") : undefined;
};
const readJson = (...path: readonly string[]) => JSON.parse(read(...path));

const CHECKERS = ["code-reviewer", "product-manager", "qa-engineer", "security-engineer", "staff-engineer"];
const MAKERS = ["senior-backend", "senior-frontend", "senior-sre", "technical-writer"];
const PERSONA_LIMIT = 2_500;
const CHIEF_LIMIT = 9_000;

const persona = (file: string) => {
  const [, header = "", body = ""] = read("agents", file).split(/^---$/m);
  const fields = Object.fromEntries(
    header.trim().split("\n").map((line) => [line.slice(0, line.indexOf(":")), line.slice(line.indexOf(":") + 1).trim()]),
  );
  return { file, body, fields, tools: (fields["tools"] ?? "").split(", ") };
};

const personas = readdirSync(join(root, "agents")).map(persona);
const chief = read("skills", "chief", "SKILL.md");

describe("roster", () => {
  it("has exactly the seats we document", () => {
    assert.deepEqual(personas.map(({ fields }) => fields["name"]).sort(), [...CHECKERS, ...MAKERS].sort());
  });

  personas.forEach(({ file, body, fields, tools }) =>
    describe(file, () => {
      it("has frontmatter Claude Code can load", () => {
        assert.equal(`${fields["name"]}.md`, file);
        Object.values(fields).forEach((value) => assert.doesNotMatch(value, /: | #/));
      });
      it("says when to use it", () => assert.match(fields["description"] ?? "", /\bUse\b/));
      it("returns a fixed report", () => assert.match(body, /## Return\n\n```\n(STATUS|VERDICT): /));
      it("stays short enough to be read", () => assert.ok(read("agents", file).length <= PERSONA_LIMIT));
      it("cannot reach a tracker or spawn agents", () => {
        assert.doesNotMatch(fields["tools"] ?? "", /linear|jira|atlassian|github|slack|\bAgent\b/i);
      });
      it("can edit only if it is a maker", () => {
        assert.equal(tools.includes("Edit") || tools.includes("Write"), MAKERS.includes(fields["name"] ?? ""));
      });
    }),
  );
});

describe("chief of staff", () => {
  it("mentions every seat and no unknown one", () => {
    const mentioned = [...new Set([...chief.matchAll(/`agent-company:([a-z-]+)`/g)].map(([, name]) => name))].filter(
      (name) => name !== "pages",
    );
    assert.deepEqual(mentioned.sort(), [...CHECKERS, ...MAKERS].sort());
  });
  it("starts only when a person asks", () => assert.match(chief, /^disable-model-invocation: true$/m));
  it("knows the default when the setting was never chosen", () => {
    assert.match(chief, /Setting: `\$\{user_config\.tracker_updates\}`.*placeholder.*`one-comment`/);
  });
  it("stays short enough to be followed", () => assert.ok(chief.length <= CHIEF_LIMIT));
});

describe("documents", () => {
  const vocabulary = readVocabulary(read("docs", "page-kit", "page.css"));
  const check = (folder: string, html: string) =>
    checkPage(html, { vocabulary, readLinked: (path) => readIfPresent(join(root, folder, path)) }).map(
      ({ line, message }) => `${line}: ${message}`,
    );
  const fill = (html: string) => html.replaceAll(/\{\{[^{}]*\}\}/g, "x");
  const runTemplate = read("skills", "chief", "run-template.html");

  readdirSync(join(root, "docs"))
    .filter((file) => file.endsWith(".html") && file !== "index.html")
    .forEach((file) => it(`docs/${file} follows our own rules`, () => assert.deepEqual(check("docs", read("docs", file)), [])));

  it("starts every run from a valid page", () => assert.deepEqual(check(".agent-company/runs", fill(runTemplate)), []));
  it("starts every document from a valid page", () => {
    assert.deepEqual(check("docs", fill(read("skills", "pages", "template.html"))), []);
  });
  it("keeps on the run page what a new session needs to continue", () => {
    ["Status", "Size", "Risk", "Source", "Branch", "Next step", "Acceptance", "Plan", "Decisions"].forEach((name) =>
      assert.match(runTemplate, new RegExp(`>${name}<`)),
    );
  });
  it("shows every component it offers", () => {
    const shown = readTags(`${read("docs", "components.html")}${read("docs", "index.html")}`).flatMap(({ attributes }) => (attributes.get("class") ?? "").split(" "));
    const generated = ["contents", "copy"];
    assert.deepEqual([...vocabulary.classes].filter((name) => ![...shown, ...generated].includes(name)), []);
  });
  it("hands people a page that opens anywhere, also where a viewer loads one file only", () => {
    [chief, read("skills", "pages", "SKILL.md")].forEach((skill) => assert.match(skill, /agent-company-page --single/));
  });
  it("names an HTML file for a guide wherever work is planned or briefed", () => {
    [chief, read("agents", "staff-engineer.md")].forEach((text) => assert.match(text, /`docs\/[a-z-]+\.html`/));
  });
  it("teaches only classes the kit has", () => {
    const taught = [...read("skills", "pages", "SKILL.md").matchAll(/class="([^"]+)"/g)].flatMap(([, names = ""]) => names.split(" "));
    assert.ok(taught.length > 0);
    assert.deepEqual(taught.filter((name) => !vocabulary.classes.has(name)), []);
  });
  it("copies the kit, so nothing loads from the network", () => {
    ["page.css", "fonts.css", "page.js"].forEach((file) =>
      assert.doesNotMatch(read("docs", "page-kit", file).replaceAll(/\/\*[\s\S]*?\*\//g, ""), /https?:|@import/),
    );
  });
});

describe("packaging", () => {
  const manifest = readJson(".claude-plugin", "plugin.json");
  const marketplace = readJson(".claude-plugin", "marketplace.json");

  it("keeps one version everywhere", () => assert.equal(readJson("package.json").version, manifest.version));
  it("lists the plugin in its own marketplace", () => {
    assert.deepEqual(marketplace.plugins.map(({ name, source }: { name: string; source: string }) => [name, source]), [
      [manifest.name, "./"],
    ]);
  });
  it("offers the tracker modes the guard understands, quiet by default", () => {
    const { options, default: fallback } = manifest.userConfig.tracker_updates;
    assert.deepEqual([options, fallback], [["one-comment", "silent"], "one-comment"]);
  });
  it("opens the guard when the chief starts and checks every shell and MCP call", () => {
    const { UserPromptExpansion, PreToolUse, PostToolUse } = readJson("hooks", "hooks.json").hooks;
    assert.match("agent-company:chief", new RegExp(UserPromptExpansion[0].matcher));
    assert.match(UserPromptExpansion[0].hooks[0].command, /guard\.sh open$/);
    [PreToolUse, PostToolUse].forEach(([{ matcher, hooks }]) => {
      ["Bash", "mcp__linear__save_comment"].forEach((tool) => assert.match(tool, new RegExp(`^(${matcher})$`)));
      assert.match(hooks[0].command, /guard\.sh check$/);
    });
  });
  it("blocks when the guard itself breaks", () => {
    assert.equal(readJson("hooks", "hooks.json").hooks.PreToolUse[0].hooks[0].onFailure, "block");
  });
});
