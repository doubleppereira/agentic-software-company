import { clamp, part } from "./ease.ts";

type Panel = { readonly top: number; readonly height: number };

export const progressOf = ({ panels, screen }: { readonly panels: readonly Panel[]; readonly screen: number }): number => {
  const current = Math.max(0, panels.findLastIndex(({ top }) => top <= 0));
  const panel = panels[current];
  if (!panel) return 0;
  const held = panel.height - screen;
  return Math.min(panels.length - 1, current + clamp((-panel.top - held) / screen));
};

export const visibilityOf = ({ index, progress }: { readonly index: number; readonly progress: number }): number => {
  const distance = progress - index;
  return distance < 0 ? part(distance, -0.32, -0.05) : 1 - part(distance, 0.06, 0.3);
};
