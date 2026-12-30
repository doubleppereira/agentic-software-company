import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "esbuild";

const source = join(import.meta.dirname, "..", "node_modules", "three", "src", "Three.js");

const NO_HEADSET = `
import { EventDispatcher } from "../../core/EventDispatcher.js";
export class WebXRManager extends EventDispatcher {
  enabled = false;
  isPresenting = false;
  getEnvironmentBlendMode() { return null; }
  setAnimationLoop() {}
  dispose() {}
}`;

export const slimShader = (code: string): string =>
  code
    .replace(/\/\*(?! glsl)[\s\S]*?\*\//g, "")
    .replace(/[ \t]*\/\/.*$/gm, "")
    .replace(/^[ \t]+/gm, "")
    .replace(/\n{2,}/g, "\n");

export const slimThree: Plugin = {
  name: "slim-three",
  setup: (build) => {
    build.onResolve({ filter: /^three$/ }, () => ({ path: source, sideEffects: false }));
    build.onLoad({ filter: /\.glsl\.js$/ }, ({ path }) => ({ contents: slimShader(readFileSync(path, "utf8")) }));
    build.onLoad({ filter: /WebXRManager\.js$/ }, ({ path }) => ({ contents: NO_HEADSET, resolveDir: join(path, "..") }));
  },
};
