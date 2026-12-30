import { basename, join } from "node:path";
import { build } from "esbuild";
import { slimThree } from "./slim.ts";

export type Script = { readonly name: string; readonly text: string };

export const bundleSite = async (): Promise<readonly Script[]> => {
  const { outputFiles } = await build({
    entryPoints: ["home.ts", "scene.ts"].map((file) => join(import.meta.dirname, file)),
    outdir: "out",
    bundle: true,
    minify: true,
    write: false,
    format: "iife",
    target: "es2022",
    legalComments: "eof",
    plugins: [slimThree],
  });
  return outputFiles.map(({ path, text }) => ({ name: basename(path), text }));
};
