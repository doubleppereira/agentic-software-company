import type { Finding } from "./check.ts";
import type { Tag } from "./html.ts";
import type { Vocabulary } from "./vocabulary.ts";

const BANNED = new Set("base embed form frame iframe object style".split(" "));
const KIT_FILE = /^(?!\/\/|[a-z]+:).*page-kit\/(?:page\.css|fonts\.css|brand\.css|page\.js)$/i;
const UNSAFE_LINK = /^[\s\0]*(?:javascript|data|vbscript):/i;

const words = (value: string) => value.split(/\s+/).filter(Boolean);

const checkElement = ({ name, attributes }: Tag): readonly string[] => {
  if (BANNED.has(name)) return [`<${name}> is not allowed`];
  if (name === "script" && !KIT_FILE.test(attributes.get("src") ?? "")) {
    return ["<script> is not allowed, only page-kit/page.js. Escape < as &lt; in copied text"];
  }
  if (name === "link" && attributes.get("rel") !== "icon" && !KIT_FILE.test(attributes.get("href") ?? "")) {
    return ["<link> may only load an icon, or page.css, fonts.css and brand.css from page-kit/"];
  }
  return [];
};

const checkAttribute = (name: string, value: string): readonly string[] => {
  if (name.startsWith("on")) return [`${name} is not allowed. Escape < as &lt; in copied text`];
  if (name === "style") return ["no style attribute, use the kit's classes"];
  if (/^(?:xlink:)?href$/.test(name) && UNSAFE_LINK.test(value)) return [`unsafe link: ${value.trim().slice(0, 40)}`];
  return [];
};

const checkWords = ({ attributes }: Tag, { classes, values }: Vocabulary): readonly string[] => {
  const unknownClasses = words(attributes.get("class") ?? "")
    .filter((name) => !classes.has(name))
    .map((name) => `the kit has no class "${name}"`);
  const unknownValues = [...values].flatMap(([attribute, known]) =>
    words(attributes.get(attribute) ?? "")
      .filter((value) => !known.has(value))
      .map((value) => `${attribute} cannot be "${value}", use one of: ${[...known].join(", ")}`),
  );
  return [...unknownClasses, ...unknownValues];
};

export const checkContent = (tags: readonly Tag[], vocabulary: Vocabulary): readonly Finding[] =>
  tags
    .filter(({ kind }) => kind !== "close")
    .flatMap((tag) =>
      [
        ...checkElement(tag),
        ...[...tag.attributes].flatMap(([name, value]) => checkAttribute(name, value)),
        ...checkWords(tag, vocabulary),
      ].map((message) => ({ at: tag.start, message })),
    );
