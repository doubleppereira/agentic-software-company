export type Tag = {
  readonly name: string;
  readonly kind: "open" | "close" | "empty";
  readonly attributes: ReadonlyMap<string, string>;
  readonly start: number;
  readonly end: number;
};

const MARKUP = /<!--[\s\S]*?(?:-->|$)|<(\/?)([a-z][^\s/>]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;
const ATTRIBUTE = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
const VOID = new Set("area base br col embed hr img input link meta source track wbr".split(" "));

const readAttributes = (source: string): ReadonlyMap<string, string> =>
  new Map(
    [...source.matchAll(ATTRIBUTE)].map(([, name = "", double, single, bare]) => [
      name.toLowerCase(),
      double ?? single ?? bare ?? "",
    ]),
  );

const kindOf = (name: string, slash: string, rest: string): Tag["kind"] => {
  if (slash) return "close";
  return VOID.has(name) || rest.endsWith("/") ? "empty" : "open";
};

export const readTags = (html: string): readonly Tag[] =>
  [...html.matchAll(MARKUP)].flatMap((match) => {
    const [text, slash = "", rawName, rest = ""] = match;
    if (rawName === undefined) return [];
    const name = rawName.toLowerCase();
    return [
      {
        name,
        kind: kindOf(name, slash, rest),
        attributes: readAttributes(rest),
        start: match.index,
        end: match.index + text.length,
      },
    ];
  });

export const lineAt = (html: string, position: number): number => html.slice(0, position).split("\n").length;
