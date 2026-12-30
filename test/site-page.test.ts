import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { Window } from "happy-dom";
import { type Object3D, Raycaster, Vector3 } from "three";
import { createBlock } from "../site/block.ts";
import { CAST } from "../site/cast.ts";
import { readPage } from "../site/page.ts";
import { createTroupe } from "../site/troupe.ts";

const docs = join(import.meta.dirname, "..", "docs");
const WAKE = 2;
const LOGO = 5;

const open = (kind?: "is-3d" | "no-3d") => {
  const window = new Window({ innerWidth: 1440, innerHeight: 900 });
  window.document.write(readFileSync(join(docs, "index.html"), "utf8").replace(/<(?:script|link|meta)[^>]*>(?:<\/script>)?/g, ""));
  const style = window.document.createElement("style");
  style.textContent = readFileSync(join(docs, "home", "home.css"), "utf8");
  window.document.head.append(style);
  if (kind) window.document.documentElement.classList.add(kind);
  const styleOf = (selector: string) => {
    const element = window.document.querySelector(selector);
    assert.ok(element, selector);
    return window.getComputedStyle(element);
  };
  return { window, styleOf };
};

const readOpenPage = () => {
  const { window } = open("is-3d");
  const { document, HTMLElement, HTMLCanvasElement, HTMLInputElement, HTMLButtonElement, innerHeight } = window;
  Object.assign(globalThis, { document, HTMLElement, HTMLCanvasElement, HTMLInputElement, HTMLButtonElement, innerHeight });
  Object.assign(globalThis, { getComputedStyle: window.getComputedStyle.bind(window) });
  return { document, page: readPage() };
};

describe("page without its scene", () => {
  it("shows every word again when the graphics stop working", () => {
    const { document, page } = readOpenPage();
    const touched = () =>
      [...document.querySelectorAll("#story *")].filter((element) => element.getAttribute("style") || element.hasAttribute("data-away")).length;
    page.showWords(WAKE);
    page.paint(WAKE);
    page.placeName(1, 300, 300);
    assert.ok(touched() >= 8);
    page.flatten();
    assert.equal(touched(), 0);
  });

  [undefined, "no-3d" as const].forEach((kind) => {
    const when = kind ? "when there is no scene" : "while the scene loads";
    it(`keeps dark words on a light ground ${when}`, () => {
      const { styleOf } = open(kind);
      ["ask", "wake", "check"].forEach((scene) => assert.match(styleOf(`[data-scene="${scene}"]`).backgroundColor, /^#(?:f7c4cf|eef4f3|ff6242)$/, scene));
    });
    it(`offers no button for the team to jump ${when}`, () => assert.equal(open(kind).styleOf("#yes").display, "none"));
  });

  it("lets the scene through, and offers the button, once there is a scene", () => {
    const { styleOf } = open("is-3d");
    assert.equal(styleOf('[data-scene="ask"]').backgroundColor, "");
    assert.equal(styleOf("#yes").display, "inline-grid");
  });
});

describe("touching a block", () => {
  const act = (troupe: ReturnType<typeof createTroupe>, time: number) =>
    troupe.act({
      moment: { seconds: 0.016, time, still: false },
      progress: LOGO,
      view: { aspect: 1.6, span: 6.5, shift: [0, 0] },
      called: [],
      pointer: undefined,
      dark: 1,
    });

  [
    { part: "face", x: 0, y: -0.45 },
    { part: "eyeball", x: 0.36, y: 0 },
    { part: "pupil", x: 0.2115, y: 0 },
  ].forEach(({ part, x, y }) =>
    it(`makes it hop, and nobody else, on its ${part}`, () => {
      const troupe = createTroupe();
      const [chief, ...others] = troupe.bodies;
      assert.ok(chief);
      act(troupe, 1);
      troupe.bodies.forEach((body) => body.updateMatrixWorld(true));
      const before = troupe.bodies.map(({ position }) => position.z);
      const [touched] = new Raycaster(chief.localToWorld(new Vector3(x, y, 5)), new Vector3(0, 0, -1)).intersectObjects(troupe.bodies);
      assert.ok(touched);
      troupe.poke(touched.object);
      act(troupe, 1.2);
      assert.ok(chief.position.z > (before[0] ?? 0) + 0.2);
      others.forEach(({ position }, index) => assert.equal(position.z, before[index + 1]));
    }),
  );
});

const isShown = (part: Object3D | null): boolean => part === null || (part.visible && isShown(part.parent));

describe("an eye", () => {
  const partsAt = (lid: number) => {
    const [actor] = CAST;
    assert.ok(actor);
    const { body, pose } = createBlock(actor);
    pose({ at: [0, 0, 0], turn: [0, 0, 0], scale: 1, lid, look: [0, 0], follow: 0, loose: 0 }, [0, 0]);
    const shown = (name: string) => body.getObjectsByProperty("name", name).filter(isShown).length;
    return { balls: shown("ball"), glints: shown("glint"), lashes: shown("lash") };
  };

  it("shines when open", () => assert.deepEqual(partsAt(0), { balls: 2, glints: 2, lashes: 0 }));
  it("neither shines nor sleeps when it squints", () => assert.deepEqual(partsAt(0.5), { balls: 2, glints: 0, lashes: 0 }));
  it("shows only its lashes when closed", () => assert.deepEqual(partsAt(0.93), { balls: 0, glints: 0, lashes: 2 }));
});
