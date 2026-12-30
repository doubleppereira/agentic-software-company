import type { Argv } from "./types.ts";

export const dropLeadingOptions = (args: Argv, optionsWithValue: ReadonlySet<string>): Argv => {
  const [head] = args;
  if (head === undefined || !head.startsWith("-")) return args;
  return dropLeadingOptions(args.slice(optionsWithValue.has(head) ? 2 : 1), optionsWithValue);
};

export const positionals = (args: Argv, optionsWithValue: ReadonlySet<string>): Argv =>
  args.filter((argument, index) => !argument.startsWith("-") && !optionsWithValue.has(args[index - 1] ?? ""));

export const optionValue = (args: Argv, names: readonly string[]): string | undefined => {
  const index = args.findIndex((argument) => names.some((name) => argument === name || argument.startsWith(`${name}=`)));
  const found = args[index];
  if (found === undefined) return undefined;
  return found.includes("=") ? found.slice(found.indexOf("=") + 1) : args[index + 1];
};
