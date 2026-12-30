import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

type Keyframe = { readonly t: number; readonly s: readonly number[]; readonly o?: unknown; readonly i?: unknown };
type Property = { readonly a: 0 | 1; readonly k: readonly Keyframe[] };
type Layer = {
  readonly nm: string;
  readonly ip: number;
  readonly op: number;
  readonly st: number;
  readonly ks: Readonly<Record<string, Property>>;
};
type Lottie = { readonly ip: number; readonly op: number; readonly layers: readonly Layer[] };

const root = join(import.meta.dirname, "..");
const brand = join(root, "docs", "brand");
const read = (file: string) => readFileSync(join(brand, file), "utf8");
const readLottie = (file: string): Lottie => JSON.parse(read(file));
const moving = ({ ks }: Layer) => Object.values(ks).filter(({ a }) => a === 1);

const LOTTIES = ["logo.json", "logo-white.json"];
const ANIMATED = ["logo-animated.svg", "logo-white-animated.svg"];

describe("logo", () => {
  LOTTIES.forEach((file) =>
    describe(file, () => {
      const { ip, op, layers } = readLottie(file);

      it("gives every layer the times without which players hide it", () => {
        layers.forEach((layer) => assert.deepEqual([layer.ip, layer.op, layer.st].map(Number.isFinite), [true, true, true]));
      });

      it("eases every move, because players freeze on a keyframe without handles", () => {
        layers.flatMap(moving).forEach(({ k }) => k.slice(0, -1).forEach((key) => assert.ok(key.i && key.o, `frame ${key.t}`)));
      });

      it("ends as it starts, so a loop does not jump", () => {
        const always = layers.filter((layer) => layer.ip === ip && layer.op === op && layer.nm === "Chief");
        assert.equal(always.length, 1);
        always.flatMap(moving).forEach(({ k }) => assert.deepEqual(k.at(-1)?.s, k[0]?.s));
      });
    }),
  );

  it("differs between light and dark grounds only in the colour of the building", () => {
    assert.equal(read("logo-animated.svg").replaceAll("#0a4a54", "#ffffff"), read("logo-white-animated.svg"));
    assert.equal(read("logo.svg").replaceAll("#0a4a54", "#ffffff"), read("logo-white.svg"));
  });

  ANIMATED.forEach((file) =>
    it(`${file} stands still for people who ask for less motion`, () => {
      assert.match(read(file), /@media \(prefers-reduced-motion:reduce\)\{g\{animation:none!important\}/);
    }),
  );

  it("has no script and loads nothing", () => {
    const pictures = readdirSync(brand).filter((file) => file.endsWith(".svg"));
    assert.equal(pictures.length, 10);
    pictures.forEach((file) => assert.doesNotMatch(read(file), /<script|href=|url\(|@import/i));
  });
});
