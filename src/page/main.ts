import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { checkPage } from "./check.ts";
import { readTags } from "./html.ts";
import { toFilePath } from "./path.ts";
import { toSinglePage } from "./single.ts";
import { readVocabulary } from "./vocabulary.ts";

const KIT = join(import.meta.dirname, "..", "..", "docs", "page-kit");
const KIT_FILES = ["fonts.css", "page.css", "page.js", "FONT-LICENSES.txt"];
const USAGE = `Usage: agent-company-page <page.html>...            add the page kit and check each page
       agent-company-page --single <page.html> <out.html>  also write one file that needs no other`;

const readKit = (file: string) => readFileSync(join(KIT, file), "utf8");

const readIfPresent = (path: string): string | undefined => {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return undefined;
  }
};

const kitFolder = (page: string, html: string): string => {
  const href = readTags(html)
    .map(({ attributes }) => attributes.get("href") ?? "")
    .find((target) => /^(?!\/|[a-z]+:).*page\.css$/i.test(target));
  return resolve(dirname(page), dirname(href ?? ""));
};

const installKit = (folder: string): void => {
  if (basename(folder) !== "page-kit" || folder === KIT) return;
  mkdirSync(folder, { recursive: true });
  KIT_FILES.filter((file) => readIfPresent(join(folder, file)) !== readKit(file)).forEach((file) =>
    writeFileSync(join(folder, file), readKit(file)),
  );
};

const inspect = (page: string): readonly string[] => {
  const html = readIfPresent(page);
  if (html === undefined) return [`${page}: cannot read it`];
  const folder = kitFolder(page, html);
  installKit(folder);
  return checkPage(html, {
    vocabulary: readVocabulary(`${readKit("page.css")}${readIfPresent(join(folder, "brand.css")) ?? ""}`),
    readLinked: (path) => readIfPresent(resolve(dirname(page), path)),
  }).map(({ line, message }) => `${page}:${line}: ${message}`);
};

const checkAll = (pages: readonly string[]): number => {
  const results = pages.map((page) => ({ page, problems: inspect(page) }));
  results.forEach(({ page, problems }) =>
    problems.length === 0 ? console.log(`${page}: ok`) : console.error(problems.join("\n")),
  );
  return results.some(({ problems }) => problems.length > 0) ? 1 : 0;
};

const writeSingle = (page: string, output: string): number => {
  const problems = inspect(page);
  if (problems.length > 0) {
    console.error(problems.join("\n"));
    return 1;
  }
  const html = toSinglePage({
    html: readFileSync(page, "utf8"),
    readFile: (path) => readFileSync(resolve(dirname(page), toFilePath(path))),
  });
  writeFileSync(output, html);
  console.log(`${output}: ok`);
  return 0;
};

const main = (args: readonly string[]): number => {
  const [first, page, output] = args;
  if (first === "--single" && page && output && resolve(page) !== resolve(output)) return writeSingle(page, output);
  if (first && !first.startsWith("-")) return checkAll(args);
  console.error(USAGE);
  return 2;
};

process.exitCode = main(process.argv.slice(2));
