import type { Argv } from "./types.ts";

const HEREDOC = /<<-?[ \t]*(['"]?)([A-Za-z_]\w*)\1([^\n]*)\n(?:[\s\S]*?\n)??[ \t]*\2(?=\s|\)|$)/g;
const WORD = /(?:'[^']*'|"(?:\\[\s\S]|[^"\\])*"|\\[\s\S]|[^\s'"\\;|&()<>`])+/;
const LEXEME = new RegExp(`(?<word>${WORD.source})|(?<separator>\\n|[;|&()\`])`, "g");
const QUOTED_OR_ESCAPED = /'([^']*)'|"((?:\\[\s\S]|[^"\\])*)"|\\([\s\S])/g;
const SUBSTITUTION = /\$\(([\s\S]*?)\)|`([^`]*)`/g;
const ASSIGNMENT = /^[A-Za-z_]\w*=/;
const PREFIXES = new Set([
  "command", "builtin", "exec", "sudo", "env", "time", "nohup", "xargs", "timeout", "nice",
  "if", "then", "elif", "else", "while", "until", "do", "!", "{",
]);
const PREFIX_OPTION = /^(-|\d)/;
const SHELLS = new Set(["sh", "bash", "zsh", "dash"]);

const unquote = (word: string): string =>
  word.replace(QUOTED_OR_ESCAPED, (_match, single?: string, double?: string, escaped?: string) =>
    single ?? double?.replace(/\\(["\\$`])/g, "$1") ?? escaped ?? "",
  );

const substitutionsIn = (source: string): readonly string[] =>
  [...source.matchAll(LEXEME)]
    .flatMap(({ groups }) => [...(groups?.["word"] ?? "").matchAll(QUOTED_OR_ESCAPED)])
    .flatMap(([, , double = ""]) => [...double.replace(/\\[\s\S]/g, "").matchAll(SUBSTITUTION)])
    .map(([, dollar, backtick]) => dollar ?? backtick ?? "");

const splitCommands = (source: string): readonly Argv[] =>
  [...source.matchAll(LEXEME)].reduce<readonly Argv[]>(
    (commands, { groups }) =>
      groups?.["word"] === undefined
        ? [...commands, []]
        : [...commands.slice(0, -1), [...(commands.at(-1) ?? []), unquote(groups["word"])]],
    [[]],
  );

const withoutPrefixes = (argv: Argv): Argv => {
  const [head, ...rest] = argv;
  if (head === undefined) return [];
  if (ASSIGNMENT.test(head)) return withoutPrefixes(rest);
  if (PREFIXES.has(head)) return withoutPrefixes(rest.slice(rest.findIndex((word) => !PREFIX_OPTION.test(word))));
  return [head.split("/").at(-1) ?? head, ...rest];
};

const nestedScript = ([program = "", ...args]: Argv): string | undefined => {
  if (program === "eval") return args.join(" ");
  if (!SHELLS.has(program)) return undefined;
  const flag = args.findIndex((argument) => /^-[a-z]*c$/.test(argument));
  return flag === -1 ? undefined : args[flag + 1];
};

export const parseCommands = (source: string): readonly Argv[] => {
  const text = source.replace(HEREDOC, "$3");
  const commands = splitCommands(text)
    .map(withoutPrefixes)
    .filter((argv) => argv.length > 0);
  const scripts = commands.map(nestedScript).filter((script) => script !== undefined);
  return [...commands, ...[...scripts, ...substitutionsIn(text)].flatMap(parseCommands)];
};
