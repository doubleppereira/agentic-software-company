import { mix } from "./ease.ts";
import type { Pose, View } from "./poses.ts";

export type Point = readonly [number, number];

export const lookOf = ({ at: [x, y], look, follow }: Pose, { span, aspect, shift }: View, pointer: Point | undefined): Point => {
  if (!pointer) return look;
  const awayX = ((pointer[0] / 2 - shift[0]) * span * aspect - x) / 2.4;
  const awayY = ((pointer[1] / 2 - shift[1]) * span - y) / 2.4;
  const far = Math.max(1, Math.hypot(awayX, awayY));
  return [mix(look[0], awayX / far, follow), mix(look[1], awayY / far, follow)];
};
