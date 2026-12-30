import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { decideBash } from "./bash-policy.ts";
import { strictest } from "./decision.ts";
import { classifyTrackerWrites, decideTracker } from "./tracker-policy.ts";
import type { Decision, Seat, ToolCall, TrackerMode } from "./types.ts";

type HookEvent = { readonly name: string; readonly seat: Seat; readonly call: ToolCall; readonly response: unknown };

const EXCERPT_LENGTH = 400;
const ledger = join(process.env["CLAUDE_PLUGIN_DATA"] ?? "", "comments");
const mode: TrackerMode = process.env["CLAUDE_PLUGIN_OPTION_TRACKER_UPDATES"] === "silent" ? "silent" : "one-comment";

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const parseEvent = (text: string): HookEvent => {
  const event: unknown = JSON.parse(text);
  if (!isRecord(event) || typeof event["tool_name"] !== "string" || !isRecord(event["tool_input"])) {
    throw new Error("unexpected hook input");
  }
  return {
    name: String(event["hook_event_name"]),
    seat: event["agent_id"] !== undefined || String(event["agent_type"]).startsWith("agent-company:") ? "persona" : "chief",
    call: { name: event["tool_name"], input: event["tool_input"], cwd: String(event["cwd"]) },
    response: event["tool_response"],
  };
};

const ledgerFile = (issue: string): string => join(ledger, createHash("sha256").update(issue).digest("hex"));

const previousComment = (issue: string): string | undefined => {
  try {
    return readFileSync(ledgerFile(issue), "utf8");
  } catch (error) {
    if (isRecord(error) && error["code"] === "ENOENT") return undefined;
    throw error;
  }
};

const recordComments = ({ call, response }: HookEvent): void => {
  mkdirSync(ledger, { recursive: true });
  classifyTrackerWrites(call)
    .flatMap((write) => (write.kind === "comment" && write.issue !== undefined ? [write.issue] : []))
    .forEach((issue) => writeFileSync(ledgerFile(issue), (JSON.stringify(response) ?? "").slice(0, EXCERPT_LENGTH)));
};

const decide = ({ seat, call }: HookEvent): Decision => {
  const command = call.input["command"];
  const bash = call.name === "Bash" && typeof command === "string" ? [decideBash(seat, command)] : [];
  return strictest([...bash, decideTracker({ seat, mode, writes: classifyTrackerWrites(call), previousComment })]);
};

const report = (decision: Decision): void => {
  if (decision.kind === "allow") return;
  const { kind: permissionDecision, reason: permissionDecisionReason } = decision;
  process.stdout.write(
    JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision, permissionDecisionReason } }),
  );
};

try {
  const event = parseEvent(readFileSync(0, "utf8"));
  if (event.name === "PostToolUse") recordComments(event);
  else report(decide(event));
} catch (error) {
  process.stderr.write(`agent-company guard failed: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
