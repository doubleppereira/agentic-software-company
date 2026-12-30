import { clamp } from "./ease.ts";
import type { Pose } from "./poses.ts";

const JUMP_SECONDS = 1.5;
const BLINK_SECONDS = 0.16;

export const blinkAt = ({ index, time }: { readonly index: number; readonly time: number }): number => {
  const since = (time + index * 1.7) % (3.4 + index * 0.41);
  return since < BLINK_SECONDS ? Math.sin((since / BLINK_SECONDS) * Math.PI) : 0;
};

export const jumpAt = (since: number) => {
  const done = clamp(since / JUMP_SECONDS);
  const left = 1 - done;
  return { lift: Math.abs(Math.sin(done * Math.PI * 3)) * 0.6 * left, turned: 1 - left ** 3 };
};

export type Way = "up" | "out";
type Beat = { readonly index: number; readonly floor: number; readonly time: number; readonly since: number; readonly way: Way };

export const alive = (pose: Pose, { index, floor, time, since, way }: Beat): Pose => {
  const { lift, turned } = jumpAt(since);
  const [x, y, z] = pose.at;
  const [turnX, turnY, turnZ] = pose.turn;
  const sway = pose.loose * Math.sin(time * 1.25 + index * 1.9);
  const up = way === "up" ? lift * (0.4 + (floor + 1) * 0.35) : 0;
  const spin = index === 0 && turned < 1 ? turned * Math.PI * 2 : 0;
  return {
    ...pose,
    at: [x, y + sway * 0.035 + up, way === "out" ? z + lift * 1.6 : z],
    turn: [turnX, turnY + spin, turnZ + sway * 0.018],
    lid: Math.max(pose.lid, blinkAt({ index, time })),
  };
};
