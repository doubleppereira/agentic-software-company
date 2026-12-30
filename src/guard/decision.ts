import type { Decision } from "./types.ts";

const SEVERITY = { allow: 0, ask: 1, deny: 2 } as const;

export const allow: Decision = { kind: "allow" };

export const ask = (reason: string): Decision => ({ kind: "ask", reason });

export const deny = (reason: string): Decision => ({ kind: "deny", reason });

export const strictest = (decisions: readonly Decision[]): Decision =>
  decisions.reduce((worst, next) => (SEVERITY[next.kind] > SEVERITY[worst.kind] ? next : worst), allow);
