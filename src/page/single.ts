import { createHash } from "node:crypto";
import { SECURITY_POLICY } from "./head-rules.ts";

type SinglePage = { readonly html: string; readonly readFile: (path: string) => Buffer };

const PICTURE_TYPES: Readonly<Record<string, string>> = {
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  png: "image/png",
  svg: "image/svg+xml",
  webp: "image/webp",
};

const hash = (content: string) => `'sha256-${createHash("sha256").update(content).digest("base64")}'`;

const policyFor = (styles: readonly string[], script: string) =>
  `default-src 'none'; style-src ${styles.map(hash).join(" ")}; script-src ${hash(script)}; font-src data:; img-src data:; base-uri 'none'; form-action 'none'`;

const embed = (path: string, picture: Buffer) => {
  const type = PICTURE_TYPES[path.split(".").at(-1)?.toLowerCase() ?? ""] ?? "application/octet-stream";
  return `data:${type};base64,${picture.toString("base64")}`;
};

const STYLE_LINK = /<link [^>]*href="([^"]+)"[^>]*>/g;
const PICTURE = /(<img [^>]*src=)(["'])(?!data:)(.+?)\2/g;
const SCRIPT = /<script [^>]*src="([^"]+)"[^>]*><\/script>\n?/;

export const toSinglePage = ({ html, readFile }: SinglePage): string => {
  const read = (path = "") => readFile(path).toString("utf8");
  const styles = [...html.matchAll(STYLE_LINK)].map(([, path]) => read(path));
  const script = read(SCRIPT.exec(html)?.[1]);
  return html
    .replace(SECURITY_POLICY, () => policyFor(styles, script))
    .replace(STYLE_LINK, (_, path: string) => `<style>${read(path)}</style>`)
    .replace(SCRIPT, "")
    .replace("</body>", () => `<script>${script}</script>\n</body>`)
    .replace(PICTURE, (_, before: string, _quote: string, path: string) => `${before}"${embed(path, readFile(path))}"`);
};
