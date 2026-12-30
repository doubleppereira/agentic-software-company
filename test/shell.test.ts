import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseCommands } from "../src/guard/shell.ts";

const parses = (source: string, expected: readonly (readonly string[])[]) =>
  it(source.replaceAll("\n", "\\n"), () => assert.deepEqual(parseCommands(source), expected));

const nest = (script: string, levels: number): string =>
  levels === 0 ? script : nest(`eval ${JSON.stringify(script)}`, levels - 1);

describe("quoting", () => {
  parses("a 'b c' d", [["a", "b c", "d"]]);
  parses('a "b c" d', [["a", "b c", "d"]]);
  parses("a b\\ c", [["a", "b c"]]);
  parses("a b\\;c", [["a", "b;c"]]);
  parses("g'i't pu\\sh", [["git", "push"]]);
  parses('a "say \\"hi\\"" b', [["a", 'say "hi"', "b"]]);
  parses('a "x\\ny"', [["a", "x\\ny"]]);
  parses(`a "it's" && b`, [["a", "it's"], ["b"]]);
  parses(`a 'say "' && b '"'`, [["a", 'say "'], ["b", '"']]);
  parses('a "" b', [["a", "", "b"]]);
});

describe("chains", () => {
  parses("a && b || c; d | e & f\ng", [["a"], ["b"], ["c"], ["d"], ["e"], ["f"], ["g"]]);
  parses("a>out 2>&1", [["a", "out", "2"], ["1"]]);
  parses("", []);
  parses("X=1", []);
});

describe("prefixes", () => {
  parses("X=1 Y_2=b a", [["a"]]);
  parses("a X=1", [["a", "X=1"]]);
  parses("a/b=c d", [["b=c", "d"]]);
  parses("/usr/local/bin/a /b/c", [["a", "/b/c"]]);
  parses("sudo env X=1 nohup a", [["a"]]);
  [
    "command", "builtin", "exec", "sudo", "env", "time", "nohup", "xargs", "timeout", "nice",
    "if", "then", "elif", "else", "while", "until", "do", "!", "{",
  ].forEach((prefix) => parses(`${prefix} a -b`, [["a", "-b"]]));
});

describe("substitutions run, literals do not", () => {
  parses('a "$(b c)"', [["a", "$(b c)"], ["b", "c"]]);
  parses('a "`b c`"', [["a", "`b c`"], ["b", "c"]]);
  parses('a "x"$(b)', [["a", "x$"], ["b"]]);
  parses("a '$(b)'", [["a", "$(b)"]]);
  parses('a "\\$(b)"', [["a", "$(b)"]]);
  parses(`a "it's $(b)"`, [["a", "it's $(b)"], ["b"]]);
});

describe("nested scripts", () => {
  parses("bash -c 'a b'", [["bash", "-c", "a b"], ["a", "b"]]);
  parses("bash -x -lc 'a'", [["bash", "-x", "-lc", "a"], ["a"]]);
  ["sh", "bash", "zsh", "dash"].forEach((shell) => parses(`${shell} -c a`, [[shell, "-c", "a"], ["a"]]));
  parses("eval a b", [["eval", "a", "b"], ["a", "b"]]);
  parses("bash a-c b", [["bash", "a-c", "b"]]);
  parses("bash -cx a", [["bash", "-cx", "a"]]);
  parses("python -c 'a'", [["python", "-c", "a"]]);
  it("follows any depth", () => assert.deepEqual(parseCommands(nest("git push", 9)).at(-1), ["git", "push"]));
});

describe("heredoc bodies are data", () => {
  parses("a <<EOF\nb\nc\nEOF", [["a"]]);
  parses("a <<'EOF'\nb\nEOF\nc", [["a"], ["c"]]);
  parses("a <<-EOF\n\tb\n\tEOF\nc", [["a"], ["c"]]);
  parses("a <<EOF && c\nb\nEOF", [["a"], ["c"]]);
  parses("a <<EOF\nEOF\nc", [["a"], ["c"]]);
  parses("a << EOF\nEOFX\nEOF\nc", [["a"], ["c"]]);
  parses("a \"$(cat <<'EOF'\nb\nEOF\n)\"", [["a", "$(cat \n)"], ["cat"]]);
});
