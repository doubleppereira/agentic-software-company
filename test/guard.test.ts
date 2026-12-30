import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

const guard = join(import.meta.dirname, "..", "hooks", "guard.sh");

type Scenario = { readonly dataDirectory: string; readonly mode?: string; readonly path?: string };

const scenario = (overrides: Partial<Scenario> = {}): Scenario => ({
  dataDirectory: mkdtempSync(join(tmpdir(), "agent-company-")),
  ...overrides,
});

const event = (overrides: Record<string, unknown> = {}) => ({
  hook_event_name: "PreToolUse",
  tool_name: "Bash",
  tool_input: { command: "git push" },
  cwd: "/repo",
  session_id: "s-1",
  ...overrides,
});

const run = (action: "open" | "check", payload: unknown, { dataDirectory, mode, path }: Scenario) => {
  const result = spawnSync("/bin/sh", [guard, action], {
    input: typeof payload === "string" ? payload : JSON.stringify(payload),
    encoding: "utf8",
    env: {
      PATH: path ?? process.env["PATH"] ?? "",
      ...(dataDirectory === "" ? {} : { CLAUDE_PLUGIN_DATA: dataDirectory }),
      ...(mode === undefined ? {} : { CLAUDE_PLUGIN_OPTION_TRACKER_UPDATES: mode }),
    },
  });
  const output = result.stdout === "" ? undefined : JSON.parse(result.stdout).hookSpecificOutput;
  return { status: result.status, stderr: result.stderr, decision: output?.permissionDecision as string | undefined };
};

const chiefAtWork = (overrides: Partial<Scenario> = {}): Scenario => {
  const opened = scenario(overrides);
  run("open", { hook_event_name: "UserPromptExpansion", session_id: "s-1" }, { dataDirectory: opened.dataDirectory });
  return opened;
};

const comment = (overrides: Record<string, unknown> = {}) =>
  event({ tool_name: "mcp__linear__save_comment", tool_input: { issueId: "ENG-1", body: "x" }, ...overrides });

const merge = event({ tool_input: { command: "gh pr merge 1" } });

describe("who is guarded", () => {
  it("leaves ordinary sessions alone", () => {
    assert.deepEqual(run("check", merge, scenario()), { status: 0, stderr: "", decision: undefined });
    assert.equal(run("check", event({ agent_id: "a", agent_type: "other:agent" }), scenario()).decision, undefined);
  });

  it("guards the session where the chief was started, and no other", () => {
    const shared = chiefAtWork();
    assert.equal(run("check", merge, shared).decision, "ask");
    assert.equal(run("check", { ...merge, session_id: "s-2" }, shared).decision, undefined);
  });

  it("is not fooled by a session id inside a command", () => {
    const command = 'echo \'"session_id":"s-1"\' && gh pr merge 1';
    assert.equal(run("check", event({ session_id: "s-2", tool_input: { command } }), chiefAtWork()).decision, undefined);
  });

  it("guards a agent-company specialist even when called directly", () => {
    const direct = event({ agent_id: "a", agent_type: "agent-company:senior-backend" });
    assert.equal(run("check", direct, scenario()).decision, "deny");
  });

  it("holds the project's own agents to specialist rules during a run", () => {
    const shared = chiefAtWork();
    assert.equal(run("check", event({ agent_id: "a", agent_type: "senior-mobile" }), shared).decision, "deny");
    assert.equal(run("check", comment({ agent_id: "a", agent_type: "senior-mobile" }), shared).decision, "deny");
  });
});

describe("one comment per ticket", () => {
  it("remembers the first comment and refuses the second, across sessions", () => {
    const shared = chiefAtWork();
    assert.equal(run("check", comment(), shared).decision, undefined);
    run("check", comment({ hook_event_name: "PostToolUse", tool_response: { id: "c-9" } }), shared);
    run("open", { session_id: "s-2" }, shared);
    assert.equal(run("check", comment({ session_id: "s-2" }), shared).decision, "deny");
    assert.equal(run("check", comment({ tool_input: { issueId: "ENG-2", body: "x" } }), shared).decision, undefined);
  });

  it("does not count a comment that was never posted", () => {
    const shared = chiefAtWork();
    run("check", comment(), shared);
    assert.equal(run("check", comment(), shared).decision, undefined);
  });

  it("obeys the silent setting", () => {
    assert.equal(run("check", comment(), chiefAtWork({ mode: "silent" })).decision, "deny");
  });

  it("falls back to one comment when the setting is unknown", () => {
    assert.equal(run("check", comment(), chiefAtWork({ mode: "loud" })).decision, undefined);
  });
});

describe("when the guard itself is in trouble", () => {
  it("fails loudly on input it cannot read", () => {
    const { status, stderr } = run("check", '{"session_id":"s-1", nonsense', chiefAtWork());
    assert.notEqual(status, 0);
    assert.match(stderr, /agent-company/);
  });

  it("refuses to guess where its memory lives", () => {
    const { status, stderr } = run("check", merge, scenario({ dataDirectory: "" }));
    assert.equal(status, 2);
    assert.match(stderr, /CLAUDE_PLUGIN_DATA/);
  });

  it("blocks and explains when Node is missing", () => {
    const { status, stderr } = run("check", merge, chiefAtWork({ path: "/usr/bin:/bin" }));
    assert.equal(status, 2);
    assert.match(stderr, /Node 22\.18/);
  });

  it("does not need Node in ordinary sessions", () => {
    assert.equal(run("check", merge, scenario({ path: "/usr/bin:/bin" })).status, 0);
  });
});
