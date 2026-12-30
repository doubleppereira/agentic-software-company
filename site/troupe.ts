import { type Object3D, Vector3 } from "three";
import { createBlock } from "./block.ts";
import { CAST } from "./cast.ts";
import { approach } from "./ease.ts";
import { alive, type Way } from "./life.ts";
import { lookOf, type Point } from "./look.ts";
import { poseAt, type View } from "./poses.ts";
import type { Moment } from "./stage.ts";

type Memory = { readonly look: Point; readonly wake: number; readonly jumped: number; readonly way: Way };
type Act = {
  readonly moment: Moment;
  readonly progress: number;
  readonly view: View;
  readonly called: readonly number[];
  readonly pointer: Point | undefined;
  readonly dark: number;
};

const NEVER = Number.NEGATIVE_INFINITY;

export const createTroupe = () => {
  const blocks = CAST.map(createBlock);
  let memories: readonly Memory[] = CAST.map(() => ({ look: [0, 0], wake: 0, jumped: NEVER, way: "up" }));
  let clock = 0;

  const act = ({ moment: { seconds, time, still }, progress, view, called, pointer, dark }: Act) => {
    clock = time;
    const reach = (from: number, goal: number, speed: number) => (still ? goal : approach(from, goal, seconds, speed));
    memories = memories.map((memory, index) => {
      const wake = reach(memory.wake, called[index] ?? 0, 8);
      const pose = poseAt({ index, progress, view, wake });
      const goal = lookOf(pose, view, still ? undefined : pointer);
      const look: Point = [reach(memory.look[0], goal[0], 9), reach(memory.look[1], goal[1], 9)];
      const since = still ? Number.POSITIVE_INFINITY : time - memory.jumped;
      blocks[index]?.pose(still ? pose : alive(pose, { index, floor: CAST[index]?.floor ?? 0, time, since, way: memory.way }), look);
      blocks[index]?.brighten(dark);
      return { ...memory, look, wake };
    });
  };

  const cheer = () => {
    memories = memories.map((memory) => ({ ...memory, jumped: clock, way: "up" }));
  };

  const poke = (touched: Object3D) => {
    const index = blocks.findIndex(({ body }) => body.getObjectById(touched.id) !== undefined);
    memories = memories.map((memory, own) => (own === index ? { ...memory, jumped: clock, way: "out" } : memory));
  };

  const feet = () =>
    blocks.map(({ body: { position, scale } }, index) => new Vector3(position.x, position.y - scale.y * (index === 0 ? 0.8 : 0.62), position.z));

  return { bodies: blocks.map(({ body }) => body), act, cheer, poke, feet };
};
