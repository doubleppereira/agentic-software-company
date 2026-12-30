import { lineAt, readTags } from "./html.ts";
import { checkContent } from "./content-rules.ts";
import { checkHead } from "./head-rules.ts";
import { checkLinks } from "./link-rules.ts";
import { checkStructure } from "./structure-rules.ts";
import type { Vocabulary } from "./vocabulary.ts";

export { SECURITY_POLICY } from "./head-rules.ts";

export type Finding = { readonly at: number; readonly message: string };
export type Problem = { readonly line: number; readonly message: string };
export type ReadLinked = (path: string) => string | undefined;

type Context = { readonly vocabulary: Vocabulary; readonly readLinked: ReadLinked };

export const checkPage = (html: string, { vocabulary, readLinked }: Context): readonly Problem[] => {
  const tags = readTags(html);
  const findings: readonly Finding[] = [
    ...checkHead(html, tags),
    ...checkContent(tags, vocabulary),
    ...checkStructure(html, tags),
    ...checkLinks(tags, readLinked),
  ];
  return findings
    .toSorted((left, right) => left.at - right.at)
    .map(({ at, message }) => ({ line: lineAt(html, at), message }));
};
