import { Shape } from "three";
import type { Outline } from "./cast.ts";

const HALF = 0.5;
const QUARTER_TURN = Math.PI / 2;

const polygon = (points: readonly (readonly [number, number])[], round = 0.05): Shape => {
  const shape = new Shape();
  points.forEach(([x, y], index) => {
    const [beforeX, beforeY] = points.at(index - 1) ?? [x, y];
    const [afterX, afterY] = points[(index + 1) % points.length] ?? [x, y];
    const enter = round / Math.hypot(beforeX - x, beforeY - y);
    const leave = round / Math.hypot(afterX - x, afterY - y);
    const start = [x + (beforeX - x) * enter, y + (beforeY - y) * enter] as const;
    if (index === 0) shape.moveTo(...start);
    else shape.lineTo(...start);
    shape.quadraticCurveTo(x, y, x + (afterX - x) * leave, y + (afterY - y) * leave);
  });
  shape.closePath();
  return shape;
};

const OUTLINES: Readonly<Record<Outline, () => Shape>> = {
  diamond: () => polygon([[0, 0.75], [-0.75, 0], [0, -0.75], [0.75, 0]], 0.07),
  square: () => polygon([[-HALF, HALF], [-HALF, -HALF], [HALF, -HALF], [HALF, HALF]]),
  circle: () => new Shape().absarc(0, 0, HALF, 0, Math.PI * 2, false),
  arch: () => new Shape().moveTo(-HALF, -HALF).lineTo(HALF, -HALF).lineTo(HALF, 0).absarc(0, 0, HALF, 0, Math.PI, false),
  cup: () => new Shape().moveTo(HALF, HALF).lineTo(-HALF, HALF).lineTo(-HALF, 0).absarc(0, 0, HALF, Math.PI, Math.PI * 2, false),
  quarterLeft: () => new Shape().moveTo(HALF, -HALF).lineTo(HALF, HALF).absarc(HALF, -HALF, 1, QUARTER_TURN, Math.PI, false),
  quarterRight: () => new Shape().moveTo(-HALF, -HALF).lineTo(HALF, -HALF).absarc(-HALF, -HALF, 1, 0, QUARTER_TURN, false),
  leaf: () =>
    new Shape()
      .moveTo(HALF, -HALF)
      .lineTo(HALF, 0)
      .absarc(0, 0, HALF, 0, QUARTER_TURN, false)
      .lineTo(-HALF, HALF)
      .lineTo(-HALF, 0)
      .absarc(0, 0, HALF, Math.PI, Math.PI + QUARTER_TURN, false),
};

export const outlineOf = (outline: Outline): Shape => OUTLINES[outline]();
