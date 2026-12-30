export type Outline = "diamond" | "square" | "arch" | "circle" | "quarterLeft" | "quarterRight" | "cup" | "leaf";
export type Paint = "chief" | "deep" | "pink";
export type Actor = {
  readonly name: string;
  readonly from: string;
  readonly outline: Outline;
  readonly paint: Paint;
  readonly column: number;
  readonly floor: number;
  readonly eyes: readonly [number, number];
};

const CENTRE = [0, 0] as const;

export const CAST: readonly Actor[] = [
  { name: "Chief of Staff", from: "xs s m l risk", outline: "diamond", paint: "chief", column: 0, floor: 2, eyes: CENTRE },
  { name: "Product manager", from: "l", outline: "quarterLeft", paint: "deep", column: -1, floor: 1, eyes: [0.038, -0.115] },
  { name: "Staff engineer", from: "m l", outline: "square", paint: "pink", column: 0, floor: 1, eyes: CENTRE },
  { name: "Senior frontend", from: "s m l", outline: "arch", paint: "pink", column: 0, floor: -1, eyes: [0, 0.02] },
  { name: "Senior backend", from: "m l", outline: "cup", paint: "pink", column: -1, floor: 0, eyes: [0, 0.058] },
  { name: "Senior SRE", from: "l", outline: "circle", paint: "deep", column: 0, floor: 0, eyes: CENTRE },
  { name: "Technical writer", from: "l", outline: "leaf", paint: "pink", column: 1, floor: 0, eyes: CENTRE },
  { name: "QA engineer", from: "s m l", outline: "square", paint: "deep", column: 1, floor: -1, eyes: CENTRE },
  { name: "Code reviewer", from: "m l", outline: "square", paint: "deep", column: -1, floor: -1, eyes: CENTRE },
  { name: "Security engineer", from: "risk", outline: "quarterRight", paint: "deep", column: 1, floor: 1, eyes: [-0.038, -0.115] },
];
