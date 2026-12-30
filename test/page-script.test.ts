import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { Window } from "happy-dom";

const script = readFileSync(join(import.meta.dirname, "..", "docs", "page-kit", "page.js"), "utf8");

type Clipboard = { readonly writeText: (text: string) => Promise<void> };

const open = (main: string, clipboard?: Clipboard) => {
  const window = new Window();
  window.document.body.innerHTML = `<main>${main}</main>`;
  const observed: string[] = [];
  const watchers: Array<(entries: ReadonlyArray<{ isIntersecting: boolean; target: { id: string } }>) => void> = [];
  class Observer {
    constructor(callback: (typeof watchers)[number]) {
      watchers.push(callback);
    }
    observe({ id }: { id: string }) {
      observed.push(id);
    }
  }
  const selection = { selected: "", selectAllChildren: (node: { textContent: string }) => void (selection.selected = node.textContent) };
  new Function("document", "navigator", "IntersectionObserver", "getSelection", script)(
    window.document,
    { clipboard },
    Observer,
    () => selection,
  );
  return {
    document: window.document,
    observed,
    selection,
    reach: (id: string) => watchers.forEach((watch) => watch([{ isIntersecting: true, target: { id } }])),
  };
};

const sections = ["Scope", "Risks & cost", "Next"].map((name, index) => `<h2 id="s${index}">${name}</h2>`).join("");
const settle = () => new Promise((resolve) => setImmediate(resolve));

describe("contents list", () => {
  it("links every section, first thing in the page", () => {
    const { document } = open(sections);
    const list = document.querySelector("main")?.firstElementChild;
    assert.equal(list?.getAttribute("aria-label"), "Contents");
    assert.deepEqual(
      [...document.querySelectorAll(".contents a")].map((link) => [link.getAttribute("href"), link.textContent]),
      [["#s0", "Scope"], ["#s1", "Risks & cost"], ["#s2", "Next"]],
    );
  });
  it("stays away from short pages", () => {
    const { document } = open('<h2 id="a">A</h2><h2 id="b">B</h2>');
    assert.equal(document.querySelector(".contents"), null);
  });
  it("shows section names as text, never as markup", () => {
    const { document } = open(`${sections}<h2 id="x">&lt;img src=x&gt;</h2>`);
    assert.equal(document.querySelectorAll(".contents img").length, 0);
  });
  it("marks only the section being read", () => {
    const { document, observed, reach } = open(sections);
    assert.deepEqual(observed, ["s0", "s1", "s2"]);
    reach("s0");
    reach("s1");
    assert.deepEqual(
      [...document.querySelectorAll(".contents [aria-current]")].map((link) => link.textContent),
      ["Risks & cost"],
    );
  });
});

describe("copy button", () => {
  it("copies the code and says so", async () => {
    const copied: string[] = [];
    const { document } = open("<pre><code>npm test</code></pre>", { writeText: async (text) => void copied.push(text) });
    const button = document.querySelector("pre button");
    assert.equal(button?.textContent, "Copy");
    button?.dispatchEvent(new (document.defaultView as unknown as Window).Event("click"));
    await settle();
    assert.deepEqual([copied, button?.textContent], [["npm test"], "Copied"]);
  });
  const blocked: ReadonlyArray<readonly [string, Clipboard | undefined]> = [
    ["is missing", undefined],
    ["refuses", { writeText: () => Promise.reject(new Error("denied")) }],
  ];
  blocked.forEach(([reason, clipboard]) =>
    it(`selects the code when the clipboard ${reason}`, async () => {
      const { document, selection } = open("<pre><code>npm test</code></pre>", clipboard);
      const button = document.querySelector("pre button");
      button?.dispatchEvent(new (document.defaultView as unknown as Window).Event("click"));
      await settle();
      assert.deepEqual([selection.selected, button?.textContent], ["npm test", "Selected"]);
    }),
  );
});

describe("tables on a phone", () => {
  it("labels each cell with its column", () => {
    const { document } = open(
      "<table><thead><tr><th>Size</th><th>Team</th></tr></thead><tbody><tr><td>S</td><td>QA</td></tr></tbody></table>",
    );
    assert.deepEqual([...document.querySelectorAll("td")].map((cell) => cell.getAttribute("data-label")), ["Size", "Team"]);
  });
  it("leaves cells alone when the column has no name", () => {
    const { document } = open("<table><thead><tr><th></th></tr></thead><tbody><tr><td>S</td></tr></tbody></table>");
    assert.equal(document.querySelector("td")?.hasAttribute("data-label"), false);
  });
});
