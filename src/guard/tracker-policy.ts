import { dropLeadingOptions, optionValue, positionals } from "./argv.ts";
import { allow, ask, deny, strictest } from "./decision.ts";
import { parseCommands } from "./shell.ts";
import type { Argv, Decision, Seat, ToolCall, TrackerMode, TrackerWrite } from "./types.ts";

type TrackerContext = {
  readonly seat: Seat;
  readonly mode: TrackerMode;
  readonly writes: readonly TrackerWrite[];
  readonly previousComment: (issue: string) => string | undefined;
};

const CREATES = new Set(["add", "create", "post", "reply", "save", "send", "write"]);
const CHANGES = new Set(["archive", "assign", "close", "delete", "edit", "move", "remove", "transition", "update"]);
const TICKET_NOUNS = new Set(["epic", "initiative", "issue", "label", "milestone", "project", "status", "story", "ticket"]);
const ISSUE_FIELDS = ["issueId", "issueIdOrKey", "issueKey", "issue_id", "issue_key", "projectId", "ticket_id"];
const COMMENT_FIELDS = ["id", "commentId", "comment_id"];

const GH_OPTIONS = new Set(["-R", "--repo", "--hostname"]);
const GH_COMMENT_OPTIONS = new Set(["-R", "--repo", "-b", "--body", "-F", "--body-file"]);
const GH_PR_COMMENT_FLAG_VERBS = new Set(["review", "close"]);
const GH_TICKET_CHANGES = new Set(["create", "close", "delete", "edit", "lock", "pin", "reopen", "transfer", "unlock"]);

const wordsOf = (toolName: string): readonly string[] =>
  (toolName.split("__").at(-1) ?? "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z]+/);

const asText = (value: unknown): string | undefined =>
  typeof value === "string" || typeof value === "number" ? String(value) : undefined;

const firstField = (input: ToolCall["input"], fields: readonly string[]): string | undefined =>
  fields.map((field) => asText(input[field])).find((value) => value !== undefined);

const issueOf = (input: ToolCall["input"]): string | undefined => {
  const number = asText(input["issue_number"]) ?? asText(input["pullNumber"]);
  return number === undefined
    ? firstField(input, ISSUE_FIELDS)
    : `${asText(input["owner"]) ?? ""}/${asText(input["repo"]) ?? ""}#${number}`;
};

const classifyMcp = ({ name, input }: ToolCall): readonly TrackerWrite[] => {
  const words = wordsOf(name);
  const creates = words.some((word) => CREATES.has(word));
  const changes = words.some((word) => CHANGES.has(word));
  if (!creates && !changes) return [];
  if (words.includes("comment") && !words.includes("delete")) {
    return changes || firstField(input, COMMENT_FIELDS) !== undefined
      ? [{ kind: "comment-edit" }]
      : [{ kind: "comment", issue: issueOf(input) }];
  }
  return words.some((word) => word === "comment" || TICKET_NOUNS.has(word)) ? [{ kind: "ticket-change" }] : [];
};

const isCommentFlag = (argument: string): boolean => /^(-c|--comment)(=|$)/.test(argument);

const classifyGh = (argv: Argv, cwd: string): readonly TrackerWrite[] => {
  const [program, ...args] = argv;
  const [area = "", verb = "", ...rest] = dropLeadingOptions(args, GH_OPTIONS);
  if (program !== "gh" || (area !== "issue" && area !== "pr")) return [];
  if (verb === "comment" || (area === "pr" && GH_PR_COMMENT_FLAG_VERBS.has(verb) && rest.some(isCommentFlag))) {
    if (rest.includes("--edit-last")) return [{ kind: "comment-edit" }];
    const [target] = positionals(rest, GH_COMMENT_OPTIONS);
    const repository = optionValue(args, ["-R", "--repo"]) ?? cwd;
    return [{ kind: "comment", issue: target === undefined ? undefined : `${repository}#${target}` }];
  }
  return area === "issue" && GH_TICKET_CHANGES.has(verb) ? [{ kind: "ticket-change" }] : [];
};

export const classifyTrackerWrites = (call: ToolCall): readonly TrackerWrite[] => {
  if (call.name.startsWith("mcp__")) return classifyMcp(call);
  const command = call.input["command"];
  return call.name === "Bash" && typeof command === "string"
    ? parseCommands(command).flatMap((argv) => classifyGh(argv, call.cwd))
    : [];
};

const decideComment = (issue: string | undefined, isRepeat: boolean, previous: string | undefined): Decision => {
  if (issue === undefined) return deny("agent-company: name the ticket or PR this comment is for.");
  if (isRepeat) return deny(`agent-company: one comment per ticket. This command posts twice on ${issue}.`);
  return previous === undefined
    ? allow
    : deny(`agent-company: ${issue} already has its one comment. Edit that comment instead of adding another: ${previous}`);
};

export const decideTracker = ({ seat, mode, writes, previousComment }: TrackerContext): Decision => {
  if (writes.length === 0) return allow;
  if (seat === "persona") return deny("agent-company: specialists do not write to the tracker. Report to the chief of staff instead.");
  if (mode === "silent") return deny("agent-company: tracker_updates is silent, so the tracker is read-only.");
  const issues = writes.map((write) => (write.kind === "comment" ? write.issue : undefined));
  return strictest(
    writes.map((write, index) => {
      if (write.kind === "comment-edit") return allow;
      if (write.kind === "ticket-change") return ask("agent-company: this changes a ticket. Approve it?");
      const isRepeat = issues.indexOf(write.issue) !== index;
      return decideComment(write.issue, isRepeat, write.issue === undefined ? undefined : previousComment(write.issue));
    }),
  );
};
