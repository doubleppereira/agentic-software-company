export type Vector = readonly [number, number, number];

export const clamp = (value: number, low = 0, high = 1): number => Math.min(high, Math.max(low, value));
export const mix = (from: number, to: number, amount: number): number => from + (to - from) * amount;
export const part = (value: number, start: number, end: number): number => clamp((value - start) / (end - start));
export const smooth = (value: number): number => value * value * (3 - 2 * value);
export const approach = (value: number, goal: number, seconds: number, speed: number): number =>
  mix(value, goal, 1 - Math.exp(-seconds * speed));

export const mixVector = (from: Vector, to: Vector, amount: number): Vector => [
  mix(from[0], to[0], amount),
  mix(from[1], to[1], amount),
  mix(from[2], to[2], amount),
];
