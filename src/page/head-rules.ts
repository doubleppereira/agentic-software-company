import type { Finding } from "./check.ts";
import type { Tag } from "./html.ts";

export const SECURITY_POLICY =
  "default-src 'none'; style-src 'self'; script-src 'self'; font-src data:; img-src 'self' data:; base-uri 'none'; form-action 'none'";

type Need = { readonly message: string; readonly met: boolean };

const meta = (tags: readonly Tag[], key: string, name: string) =>
  tags.find(({ name: tag, attributes }) => tag === "meta" && attributes.get(key)?.toLowerCase() === name)?.attributes.get("content");

const loads = (tags: readonly Tag[], attribute: string, file: string) =>
  tags.some(({ attributes }) => attributes.get(attribute)?.endsWith(`page-kit/${file}`));

const titleOf = (html: string) => /<title>([^<]*)<\/title>/i.exec(html)?.[1]?.trim() ?? "";

export const checkHead = (html: string, tags: readonly Tag[]): readonly Finding[] => {
  const root = tags.find(({ name }) => name === "html");
  const mainHeadings = tags.filter(({ name, kind }) => name === "h1" && kind === "open");
  const needs: readonly Need[] = [
    { message: "start with <!doctype html>", met: /^\s*<!doctype html>/i.test(html) },
    { message: 'say the language: <html lang="en">', met: Boolean(root?.attributes.get("lang")) },
    { message: "give the page a <title>", met: titleOf(html) !== "" },
    { message: "add the viewport <meta>", met: Boolean(meta(tags, "name", "viewport")) },
    {
      message: `copy the Content-Security-Policy <meta> exactly: ${SECURITY_POLICY}`,
      met: meta(tags, "http-equiv", "content-security-policy") === SECURITY_POLICY,
    },
    { message: "link page-kit/fonts.css", met: loads(tags, "href", "fonts.css") },
    { message: "link page-kit/page.css", met: loads(tags, "href", "page.css") },
    { message: "load page-kit/page.js", met: loads(tags, "src", "page.js") },
    { message: `use exactly one <h1>, found ${mainHeadings.length}`, met: mainHeadings.length === 1 },
  ];
  return needs.filter(({ met }) => !met).map(({ message }) => ({ at: 0, message }));
};
