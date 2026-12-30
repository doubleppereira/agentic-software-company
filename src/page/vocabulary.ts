export type Vocabulary = {
  readonly classes: ReadonlySet<string>;
  readonly values: ReadonlyMap<string, ReadonlySet<string>>;
};

const NOT_SELECTORS = /\/\*[\s\S]*?\*\/|\{[^{}]*\}/g;
const DATA_VALUE = /\[(data-[\w-]+)[~]?="([^"]*)"\]/g;
const QUOTED = /"[^"]*"/g;
const CLASS = /\.([a-z][\w-]*)/gi;

export const readVocabulary = (css: string): Vocabulary => {
  const selectors = css.replace(NOT_SELECTORS, " ");
  const pairs = [...selectors.matchAll(DATA_VALUE)].map(([, name = "", value = ""]) => ({ name, value }));
  return {
    classes: new Set([...selectors.replace(QUOTED, "").matchAll(CLASS)].map(([, name = ""]) => name)),
    values: new Map(
      [...Map.groupBy(pairs, ({ name }) => name)].map(([name, group]) => [name, new Set(group.map(({ value }) => value))]),
    ),
  };
};
