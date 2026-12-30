import { CAST, type Actor } from "./cast.ts";
import { mix, mixVector, part, smooth, type Vector } from "./ease.ts";

export type Pose = {
  readonly at: Vector;
  readonly turn: Vector;
  readonly scale: number;
  readonly lid: number;
  readonly look: readonly [number, number];
  readonly follow: number;
  readonly loose: number;
};
export type View = { readonly aspect: number; readonly span: number; readonly shift: readonly [number, number] };
type Screen = { readonly width: number; readonly height: number; readonly progress: number };
type Cue = { readonly actor: Actor; readonly index: number; readonly view: View; readonly wake: number };
type Scene = { readonly box: readonly [number, number]; readonly side: number; readonly rises?: true; readonly pose: (cue: Cue) => Pose };

const STEP = 1.077;
const CHIEF = 0;
const TEAM = CAST.length - 1;
const SQUINT = 0.5;
const ASLEEP = 0.93;
const STILL: Vector = [0, 0, 0];
const POSE: Pose = { at: STILL, turn: STILL, scale: 1, lid: 0, look: [0, 0], follow: 0, loose: 1 };

const edgeOf = ({ span, shift }: View, side: 1 | -1) => (side * 0.5 - shift[1]) * span;

const lookingFrom = ([x, y]: Vector, [goalX, goalY]: Vector): readonly [number, number] => {
  const length = Math.hypot(goalX - x, goalY - y) || 1;
  return [((goalX - x) / length) * 0.85, ((goalY - y) / length) * 0.85];
};

const homeOf = ({ column, floor }: Actor, index: number): Vector =>
  index === CHIEF ? [0, 1.617, 0] : [column * STEP, floor * STEP - 0.75, 0];

const peek = ({ index, view }: Cue): Pose => {
  if (index === CHIEF) return { ...POSE, at: [0, 0.25, 0], scale: 1.9, follow: 1 };
  const room = (view.span * view.aspect) / TEAM;
  const scale = Math.min(0.85, room * 0.84);
  const left = -(0.5 + view.shift[0]) * view.span * view.aspect;
  const at: Vector = [left + room * (index - 0.5), edgeOf(view, -1) + scale * (index % 2 === 0 ? 0.2 : 0.08), 0];
  return { ...POSE, at, scale, look: lookingFrom(at, [0, 0.25, 0]), follow: 0.35 };
};

const ask = ({ index, actor, view }: Cue): Pose =>
  index === CHIEF
    ? { ...POSE, scale: 1.95, turn: [0.06, view.aspect < 1 ? 0 : -0.42, 0], look: view.aspect < 1 ? [0, 0.7] : [-0.8, 0.1], follow: 0.25 }
    : { ...POSE, at: [actor.column * 1.72, edgeOf(view, -1) - 2.7 + actor.floor * 1.6, 0] };

const spreadOf = ({ aspect, span }: View) => (aspect < 1 ? Math.max(1.72, span * aspect * 0.31) : 1.72);

const wakeUp = ({ index, actor, view, wake }: Cue): Pose => {
  if (index === CHIEF) return { ...POSE, at: [0, 2.52, 0], scale: 0.95, look: [0, -0.75], follow: 0.3 };
  const nod = (index % 2 === 0 ? 1 : -1) * 0.13;
  return {
    ...POSE,
    at: [actor.column * spreadOf(view), actor.floor * 1.6 - 0.75, mix(-0.25, 0.6, wake)],
    turn: [mix(0.16, 0, wake), 0, mix(nod, 0, wake)],
    scale: mix(0.9, 1.06, wake),
    lid: mix(ASLEEP, 0, wake),
    follow: wake,
  };
};

const faceOff = ({ actor, view }: Cue): Pose => {
  if (actor.name === "Senior frontend") {
    return { ...POSE, at: [-1.28, -0.1, 0.1], scale: 2.1, turn: [0, 0.22, 0.03], look: [0.75, 0.35], follow: 0.12 };
  }
  if (actor.name === "QA engineer") {
    return { ...POSE, at: [1.24, 0.1, 0.35], scale: 2.1, turn: [0.04, -0.4, 0.06], lid: SQUINT, look: [-0.9, -0.12] };
  }
  const away = edgeOf(view, 1) + 4.6 + actor.floor * 1.6;
  return { ...POSE, at: [actor.column * 1.72, away, 0], turn: [0, 0, actor.column * 0.6] };
};

const YAW = -0.42;
const waiting = ({ index, actor }: Cue): Pose => {
  const [x, y] = homeOf(actor, index);
  const at: Vector = [x * Math.cos(YAW), y, -x * Math.sin(YAW)];
  return { ...POSE, at, turn: [0, YAW, 0], follow: 1, loose: 0 };
};

const logo = ({ index, actor }: Cue): Pose => {
  const at = homeOf(actor, index);
  if (index === CHIEF) return { ...POSE, at, follow: 1, loose: 0 };
  if (actor.name === "QA engineer") return { ...POSE, at, lid: SQUINT, look: [-0.8, -0.1], loose: 0 };
  return { ...POSE, at, look: lookingFrom(at, homeOf(CAST[CHIEF] ?? actor, CHIEF)), loose: 0 };
};

const SCENES: readonly Scene[] = [
  { box: [4.4, 4.4], side: 1, pose: peek },
  { box: [4, 4], side: 1, pose: ask },
  { box: [5.2, 6.5], side: 1, rises: true, pose: wakeUp },
  { box: [5.1, 3.6], side: 1, rises: true, pose: faceOff },
  { box: [4.2, 5.2], side: 1, pose: waiting },
  { box: [4.2, 5.2], side: -1, pose: logo },
];

const SHORT_PHONE = 700;
const frameOf = ({ box: [wide, high], side }: Scene, { width, height }: Omit<Screen, "progress">): View => {
  const aspect = width / height;
  if (aspect >= 1) return { aspect, span: Math.max(high / 0.8, wide / (aspect * 0.5)), shift: [0.235 * side, 0] };
  const share = height < SHORT_PHONE ? 0.43 : 0.54;
  return { aspect, span: Math.max(high / share, wide / (aspect * 0.94)), shift: [0, share / 2 - 0.485] };
};

const between = (progress: number) => {
  const first = Math.min(SCENES.length - 2, Math.max(0, Math.floor(progress)));
  return { from: SCENES[first], to: SCENES[first + 1], amount: progress - first };
};

export const viewOf = ({ width, height, progress }: Screen): View => {
  const { from, to, amount } = between(progress);
  if (!from || !to) throw new RangeError(`no scene at ${progress}`);
  const [start, end] = [frameOf(from, { width, height }), frameOf(to, { width, height })];
  const eased = smooth(part(amount, 0.05, 0.95));
  return {
    aspect: start.aspect,
    span: mix(start.span, end.span, eased),
    shift: [mix(start.shift[0], end.shift[0], eased), mix(start.shift[1], end.shift[1], eased)],
  };
};

const mixPose = (from: Pose, to: Pose, amount: number): Pose => ({
  at: mixVector(from.at, to.at, amount),
  turn: mixVector(from.turn, to.turn, amount),
  scale: mix(from.scale, to.scale, amount),
  lid: mix(from.lid, to.lid, amount),
  look: [mix(from.look[0], to.look[0], amount), mix(from.look[1], to.look[1], amount)],
  follow: mix(from.follow, to.follow, amount),
  loose: mix(from.loose, to.loose, amount),
});

const orderOf = ({ floor, column }: Actor) => ((floor + 1) * 3 + column + 1) / (TEAM + 1);

export const poseAt = ({ index, progress, view, wake }: Omit<Cue, "actor"> & { readonly progress: number }): Pose => {
  const actor = CAST[index];
  const { from, to, amount } = between(progress);
  if (!actor || !from || !to) throw new RangeError(`no pose for ${index} at ${progress}`);
  const cue = { actor, index, view, wake };
  const turnToGo = to.rises ? 1 - orderOf(actor) : orderOf(actor);
  const start = 0.05 + turnToGo * 0.3;
  const travelled = smooth(part(amount, start, start + 0.6));
  const pose = mixPose(from.pose(cue), to.pose(cue), travelled);
  const free = Math.max(from.pose(cue).loose, to.pose(cue).loose);
  const tumble = Math.sin(Math.PI * travelled) * (index % 2 === 0 ? 0.3 : -0.3) * free;
  return { ...pose, turn: [pose.turn[0], pose.turn[1], pose.turn[2] + tumble] };
};
