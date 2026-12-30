export type Seat = "persona" | "chief";

export type Decision =
  | { readonly kind: "allow" }
  | { readonly kind: "ask"; readonly reason: string }
  | { readonly kind: "deny"; readonly reason: string };

export type TrackerMode = "one-comment" | "silent";

export type TrackerWrite =
  | { readonly kind: "comment"; readonly issue: string | undefined }
  | { readonly kind: "comment-edit" }
  | { readonly kind: "ticket-change" };

export type ToolCall = {
  readonly name: string;
  readonly input: Readonly<Record<string, unknown>>;
  readonly cwd: string;
};

export type Argv = readonly string[];
