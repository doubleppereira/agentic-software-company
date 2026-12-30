import type { Finding } from "./check.ts";
import type { Tag } from "./html.ts";

type Nesting = { readonly open: readonly Tag[]; readonly findings: readonly Finding[] };

const neverClosed = ({ name, start }: Tag): Finding => ({ at: start, message: `<${name}> is never closed` });

const nest = ({ open, findings }: Nesting, tag: Tag): Nesting => {
  if (tag.kind === "empty") return { open, findings };
  if (tag.kind === "open") return { open: [...open, tag], findings };
  const match = open.findLastIndex(({ name }) => name === tag.name);
  if (match < 0) return { open, findings: [...findings, { at: tag.start, message: `</${tag.name}> closes nothing` }] };
  return { open: open.slice(0, match), findings: [...findings, ...open.slice(match + 1).map(neverClosed)] };
};

const checkNesting = (tags: readonly Tag[]): readonly Finding[] => {
  const { open, findings } = tags.reduce<Nesting>(nest, { open: [], findings: [] });
  return [...findings, ...open.map(neverClosed)];
};

const levelOf = ({ name }: Tag) => Number(name.slice(1));

const checkHeadings = (opened: readonly Tag[]): readonly Finding[] => {
  const headings = opened.filter(({ name }) => /^h[1-6]$/.test(name));
  const skipped = headings.flatMap((heading, index) => {
    const previous = headings[index - 1];
    if (!previous || levelOf(heading) <= levelOf(previous) + 1) return [];
    return [{ at: heading.start, message: `<${heading.name}> skips a level after <${previous.name}>` }];
  });
  const unlinked = headings
    .filter(({ name, attributes }) => name === "h2" && !attributes.get("id"))
    .map(({ start }) => ({ at: start, message: "<h2> needs an id, the contents list links to it" }));
  return [...skipped, ...unlinked];
};

const checkIds = (opened: readonly Tag[]): readonly Finding[] => {
  const ids = opened.flatMap(({ attributes, start }) => {
    const id = attributes.get("id");
    return id === undefined ? [] : [{ id, start }];
  });
  return ids
    .filter(({ id }, index) => ids.findIndex((other) => other.id === id) !== index)
    .map(({ id, start }) => ({ at: start, message: `id "${id}" is used twice` }));
};

const isDescribed = (attributes: Tag["attributes"]) =>
  attributes.get("aria-hidden") === "true" || (attributes.get("role") === "img" && Boolean(attributes.get("aria-label")));

const checkPictures = (opened: readonly Tag[]): readonly Finding[] =>
  opened.flatMap(({ name, attributes, start }) => {
    if (name === "img" && !attributes.has("alt")) return [{ at: start, message: "<img> needs alt text" }];
    if (name === "svg" && !isDescribed(attributes)) {
      return [{ at: start, message: '<svg> needs role="img" and aria-label, or aria-hidden="true"' }];
    }
    return [];
  });

const checkTables = (html: string, opened: readonly Tag[]): readonly Finding[] =>
  opened
    .filter(({ name, end }) => name === "table" && !/<thead[\s>]/i.test(html.slice(end).split(/<\/table/i)[0] ?? ""))
    .map(({ start }) => ({ at: start, message: "<table> needs a <thead>, phones use it to label cells" }));

const checkBlanks = (html: string): readonly Finding[] =>
  [...html.matchAll(/\{\{[^{}]*\}\}/g)].map((match) => ({ at: match.index, message: `fill in or remove ${match[0]}` }));

export const checkStructure = (html: string, tags: readonly Tag[]): readonly Finding[] => {
  const opened = tags.filter(({ kind }) => kind !== "close");
  return [
    ...checkNesting(tags),
    ...checkHeadings(opened),
    ...checkIds(opened),
    ...checkPictures(opened),
    ...checkTables(html, opened),
    ...checkBlanks(html),
  ];
};
