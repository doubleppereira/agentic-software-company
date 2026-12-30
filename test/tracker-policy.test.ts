import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classifyTrackerWrites, decideTracker } from "../src/guard/tracker-policy.ts";
import type { ToolCall, TrackerMode } from "../src/guard/types.ts";

const toolCall = (overrides: Partial<ToolCall> = {}): ToolCall => ({
  name: "mcp__linear__save_comment",
  input: { issueId: "ENG-1", body: "done" },
  cwd: "/repo",
  ...overrides,
});

const bash = (command: string) => toolCall({ name: "Bash", input: { command } });

const decide = (call: ToolCall, mode: TrackerMode = "one-comment", previous?: string) =>
  decideTracker({ seat: "chief", mode, writes: classifyTrackerWrites(call), previousComment: () => previous });

describe("a ticket gets one comment, edited in place", () => {
  it("allows the first comment", () => assert.equal(decide(toolCall()).kind, "allow"));

  it("refuses a second comment and hands back the first one to edit", () => {
    const decision = decide(toolCall(), "one-comment", '{"id":"c-9"}');
    assert.equal(decision.kind, "deny");
    assert.match(decision.kind === "deny" ? decision.reason : "", /ENG-1.*edit.*c-9/is);
  });

  it("allows editing the existing comment", () => {
    const edits = [
      toolCall({ input: { id: "c-9", body: "new" } }),
      toolCall({ name: "mcp__jira__editComment", input: { commentId: "9", body: "new" } }),
      toolCall({ name: "mcp__jira__addComment", input: { issueKey: "OPS-3", commentId: "9", body: "new" } }),
      toolCall({ name: "mcp__x__save_comment", input: { comment_id: "9", body: "new" } }),
      toolCall({ name: "mcp__github__update_issue_comment", input: { comment_id: 9, body: "new" } }),
      bash("gh issue comment 12 --edit-last --body new"),
    ];
    edits.forEach((edit) => {
      assert.deepEqual(classifyTrackerWrites(edit), [{ kind: "comment-edit" }]);
      assert.equal(decide(edit, "one-comment", "c-9").kind, "allow");
    });
  });

  it("counts each ticket separately", () => {
    const seen = (issue: string) => (issue.includes("ENG-1") ? "c-9" : undefined);
    const other = classifyTrackerWrites(toolCall({ input: { issueId: "ENG-2", body: "x" } }));
    assert.equal(decideTracker({ seat: "chief", mode: "one-comment", writes: other, previousComment: seen }).kind, "allow");
  });

  it("refuses two comments sent in one command", () => {
    assert.equal(decide(bash("gh issue comment 12 -b a && gh issue comment 12 -b b")).kind, "deny");
  });

  it("allows an edit next to a first comment", () => {
    assert.equal(decide(bash("gh issue comment 12 --edit-last -b a && gh issue comment 12 -b b")).kind, "allow");
  });

  it("refuses a comment that does not say which ticket it is for", () => {
    assert.equal(decide(bash("gh pr comment --body x")).kind, "deny");
    assert.equal(decide(toolCall({ input: { body: "x" } })).kind, "deny");
  });
});

describe("comments are recognised across trackers", () => {
  const comments: readonly (readonly [ToolCall, string])[] = [
    [toolCall(), "ENG-1"],
    [toolCall({ name: "mcp__claude_ai_Linear__save_comment" }), "ENG-1"],
    [toolCall({ name: "mcp__0a1b-22__save_comment" }), "ENG-1"],
    [toolCall({ name: "mcp__atlassian__addCommentToJiraIssue", input: { issueIdOrKey: "OPS-3" } }), "OPS-3"],
    [toolCall({ name: "mcp__github__add_issue_comment", input: { owner: "o", repo: "r", issue_number: 7 } }), "o/r#7"],
    [bash("gh issue comment 12 --body x"), "/repo#12"],
    [bash("gh -R o/r pr comment 12 --body x"), "o/r#12"],
    [bash("gh pr comment --body-file note.md 12"), "/repo#12"],
    [bash("gh pr review 12 --comment --body x"), "/repo#12"],
    [bash("gh pr review 12 -c -b x"), "/repo#12"],
    [bash("gh pr close 12 --comment x"), "/repo#12"],
    [bash("gh --hostname ghe.example pr comment 12 -b x"), "/repo#12"],
    [bash("gh pr comment -F note.md --repo=o/r 12"), "o/r#12"],
    [bash("gh pr comment --repo o/r -b x 12"), "o/r#12"],
    ...["add", "create", "post", "reply", "save", "send", "write"].map(
      (verb) => [toolCall({ name: `mcp__x__${verb}_comment` }), "ENG-1"] as const,
    ),
    ...["issueId", "issueIdOrKey", "issueKey", "issue_id", "issue_key", "projectId", "ticket_id"].map(
      (field) => [toolCall({ input: { [field]: "ENG-1" } }), "ENG-1"] as const,
    ),
    [toolCall({ name: "mcp__github__add_comment", input: { owner: "o", repo: "r", pullNumber: 7 } }), "o/r#7"],
  ];
  comments.forEach(([call, issue]) =>
    it(`${call.name} ${JSON.stringify(call.input)}`, () =>
      assert.deepEqual(classifyTrackerWrites(call), [{ kind: "comment", issue }])),
  );
});

describe("changing a ticket needs a human", () => {
  const changes = [
    toolCall({ name: "mcp__linear__save_issue", input: { id: "ENG-1", state: "Done" } }),
    toolCall({ name: "mcp__linear__create_issue_label", input: { name: "x" } }),
    toolCall({ name: "mcp__linear__save_status_update", input: { body: "x" } }),
    toolCall({ name: "mcp__atlassian__transitionJiraIssue", input: { issueIdOrKey: "OPS-3" } }),
    toolCall({ name: "mcp__linear__delete_comment", input: { id: "c-9" } }),
    ...["create", "close", "delete", "edit", "lock", "pin", "reopen", "transfer", "unlock"].map((verb) =>
      bash(`gh issue ${verb} 12`),
    ),
    ...["archive", "assign", "close", "delete", "edit", "move", "remove", "transition", "update"].map((verb) =>
      toolCall({ name: `mcp__x__${verb}_issue`, input: { id: "ENG-1" } }),
    ),
    ...["epic", "initiative", "label", "milestone", "project", "status", "story", "ticket"].map((noun) =>
      toolCall({ name: `mcp__x__create_${noun}`, input: { name: "x" } }),
    ),
  ];
  changes.forEach((change) =>
    it(`${change.name} ${JSON.stringify(change.input)}`, () => assert.equal(decide(change).kind, "ask")),
  );
});

describe("specialists never write to the tracker", () => {
  const asPersona = (call: ToolCall) =>
    decideTracker({ seat: "persona", mode: "one-comment", writes: classifyTrackerWrites(call), previousComment: () => undefined });

  it("refuses comments, edits and ticket changes", () => {
    [toolCall(), toolCall({ input: { id: "c-9" } }), toolCall({ name: "mcp__linear__save_issue" })].forEach((call) =>
      assert.equal(asPersona(call).kind, "deny"),
    );
  });
  it("lets them read", () => assert.equal(asPersona(toolCall({ name: "mcp__linear__get_issue" })).kind, "allow"));
});

describe("silent mode never writes", () => {
  it("refuses comments, edits and ticket changes", () => {
    const writes = [
      toolCall(),
      toolCall({ input: { id: "c-9", body: "x" } }),
      toolCall({ name: "mcp__linear__save_issue", input: { id: "ENG-1" } }),
      bash("gh issue comment 12 --body x"),
    ];
    writes.forEach((write) => assert.equal(decide(write, "silent").kind, "deny"));
  });
});

describe("reading and unrelated tools are untouched", () => {
  const calls = [
    toolCall({ name: "mcp__linear__get_issue", input: { id: "ENG-1" } }),
    toolCall({ name: "mcp__linear__list_comments", input: { issueId: "ENG-1" } }),
    toolCall({ name: "mcp__linear__search_issues", input: { query: "add comment" } }),
    toolCall({ name: "mcp__playwright__browser_click", input: { ref: "e1" } }),
    toolCall({ name: "Write", input: { file_path: "a.md" } }),
    bash("gh issue view 12 --comments"),
    bash("gh pr review 12 --approve"),
    bash("gh pr edit 12 --body x"),
    bash("gh pr view 12 -c"),
    bash("gh pr close 12"),
    bash("gh pr create --fill"),
    bash("gh gist create a.txt"),
    bash("gh label create bug"),
    bash("echo issue comment 12"),
    bash("echo issue close 12"),
    toolCall({ name: "mcp__files__create_file", input: { id: "1" } }),
    toolCall({ name: "Read", input: { command: "gh issue close 12" } }),
    bash("git commit -m 'add comment'"),
    toolCall({ name: "Bash", input: {} }),
  ];
  calls.forEach((call) =>
    it(`${call.name} ${JSON.stringify(call.input)}`, () => assert.deepEqual(classifyTrackerWrites(call), [])),
  );
  it("stays allowed in silent mode", () => assert.equal(decide(bash("ls"), "silent").kind, "allow"));
});
