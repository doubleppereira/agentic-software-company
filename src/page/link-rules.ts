import type { Finding, ReadLinked } from "./check.ts";
import { readTags, type Tag } from "./html.ts";
import { toFilePath } from "./path.ts";

const HAS_SCHEME = /^[\s\0]*[a-z][a-z\d+.-]*:/i;
const REMOTE = /^\s*(?:https?:)?\/\//i;

const idsOf = (tags: readonly Tag[]) => new Set(tags.flatMap(({ attributes }) => attributes.get("id") ?? []));

const checkAnchor = (target: string, ownIds: ReadonlySet<string>, readLinked: ReadLinked): readonly string[] => {
  if (HAS_SCHEME.test(target) || REMOTE.test(target)) return [];
  const path = toFilePath(target);
  const id = target.split("#")[1] ?? "";
  const linked = path === "" ? "" : readLinked(path);
  if (linked === undefined) return [`${path} does not exist`];
  const ids = path === "" ? ownIds : idsOf(readTags(linked));
  return id === "" || ids.has(id) ? [] : [`nothing has the id in ${target}`];
};

const checkSource = (source: string, readLinked: ReadLinked): readonly string[] => {
  if (REMOTE.test(source)) return ["remote files are not allowed, save it next to the page"];
  if (HAS_SCHEME.test(source) || readLinked(toFilePath(source)) !== undefined) return [];
  return [`${source} does not exist`];
};

export const checkLinks = (tags: readonly Tag[], readLinked: ReadLinked): readonly Finding[] => {
  const ownIds = idsOf(tags);
  return tags.flatMap(({ name, attributes, start }) => {
    const href = name === "a" ? attributes.get("href") : undefined;
    const isOwnFile = attributes.get("rel") === "icon" || attributes.get("href")?.endsWith("/brand.css");
    const linked = name === "link" && isOwnFile ? attributes.get("href") : undefined;
    const source = name === "script" ? undefined : attributes.get("src");
    return [
      ...(href === undefined ? [] : checkAnchor(href, ownIds, readLinked)),
      ...(linked === undefined ? [] : checkSource(linked, readLinked)),
      ...(source === undefined ? [] : checkSource(source, readLinked)),
    ].map((message) => ({ at: start, message }));
  });
};
