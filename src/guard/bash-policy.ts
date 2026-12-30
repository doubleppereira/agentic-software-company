import { dropLeadingOptions, optionValue, positionals } from "./argv.ts";
import { allow, ask, deny, strictest } from "./decision.ts";
import { parseCommands } from "./shell.ts";
import type { Argv, Decision, Seat } from "./types.ts";

const GIT_OPTIONS = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace"]);
const GH_OPTIONS = new Set(["-R", "--repo", "--hostname"]);
const PUSH_OPTIONS = new Set(["-o", "--push-option", "--receive-pack", "--exec"]);
const DEPLOY_OPTIONS = new Set(["-n", "--namespace", "--context", "--kube-context", "--kubeconfig", "--prefix", "--dir"]);

const DEFAULT_BRANCHES = new Set(["main", "master", "trunk"]);
const UNNAMED_REFSPEC = /^[+:]|[$`*]|^(HEAD|@)$/;
const DISCARDING_GIT = new Set(["stash", "reset", "clean"]);
const DESKTOP = new Set(["killall", "open", "osascript", "pkill", "xdg-open"]);
const RISKY_PUSH = /^(-[a-z]*[fd][a-z]*|--force.*|--all|--mirror|--delete|--prune)$/;

const GH_READS: Readonly<Record<string, ReadonlySet<string>>> = {
  pr: new Set(["view", "list", "diff", "checks", "status"]),
  issue: new Set(["view", "list", "status"]),
  run: new Set(["view", "list", "watch"]),
  workflow: new Set(["view", "list"]),
  release: new Set(["view", "list"]),
  repo: new Set(["view", "list"]),
  label: new Set(["list"]),
  auth: new Set(["status"]),
  search: new Set(["code", "commits", "issues", "prs", "repos"]),
};

const GH_HUMAN_OWNED: Readonly<Record<string, ReadonlySet<string>>> = {
  pr: new Set(["merge"]),
  release: new Set(["create", "delete", "edit"]),
  workflow: new Set(["run", "enable", "disable"]),
  repo: new Set(["delete", "edit", "archive", "rename"]),
};

const DEPLOYS: Readonly<Record<string, ReadonlySet<string>>> = {
  terraform: new Set(["apply", "destroy", "import"]),
  tofu: new Set(["apply", "destroy", "import"]),
  kubectl: new Set(["apply", "create", "delete", "edit", "patch", "replace", "rollout", "scale", "drain"]),
  helm: new Set(["install", "upgrade", "uninstall", "rollback"]),
  docker: new Set(["push"]),
  npm: new Set(["publish", "unpublish"]),
  pnpm: new Set(["publish"]),
  yarn: new Set(["publish"]),
  cargo: new Set(["publish"]),
};

const isRead = (args: Argv): boolean => {
  const [area = "", verb = ""] = args;
  if (area !== "api") return GH_READS[area]?.has(verb) ?? false;
  const method = optionValue(args, ["-X", "--method"])?.toUpperCase();
  const sendsFields = args.some((argument) => /^(-[fF]|--(raw-)?field|--input)(=|$)/.test(argument));
  return verb !== "graphql" && (method === "GET" || (method === undefined && !sendsFields));
};

const pushTarget = (refspec: string): string => (refspec.split(":").at(-1) ?? "").replace(/^refs\/heads\//, "");

const isSafePush = (args: Argv): boolean => {
  const [, ...refspecs] = positionals(args, PUSH_OPTIONS);
  return (
    refspecs.length > 0 &&
    !args.some((argument) => RISKY_PUSH.test(argument)) &&
    !refspecs.some((refspec) => UNNAMED_REFSPEC.test(refspec) || DEFAULT_BRANCHES.has(pushTarget(refspec)))
  );
};

const humanOwned = ([program = "", ...args]: Argv): string | undefined => {
  if (program === "git") {
    const [verb, ...rest] = dropLeadingOptions(args, GIT_OPTIONS);
    return verb === "push" && !isSafePush(rest)
      ? "git push without an explicit feature branch, or one that forces, deletes or hits a default branch"
      : undefined;
  }
  if (program === "gh") {
    const words = dropLeadingOptions(args, GH_OPTIONS);
    const [area = "", verb = ""] = words;
    const gated = area === "api" ? !isRead(words) : (GH_HUMAN_OWNED[area]?.has(verb) ?? false);
    return gated ? `gh ${area} ${verb}` : undefined;
  }
  const [verb = ""] = dropLeadingOptions(args, DEPLOY_OPTIONS);
  return DEPLOYS[program]?.has(verb) ? `${program} ${verb}` : undefined;
};

const outsidePersona = (argv: Argv): string | undefined => {
  const [program = "", ...args] = argv;
  if (program === "git") {
    const [verb = ""] = dropLeadingOptions(args, GIT_OPTIONS);
    return verb === "push" || DISCARDING_GIT.has(verb) ? `git ${verb}` : undefined;
  }
  if (program === "gh") {
    const words = dropLeadingOptions(args, GH_OPTIONS);
    return isRead(words) ? undefined : `gh ${words.slice(0, 2).join(" ")}`;
  }
  if (DESKTOP.has(program)) return program;
  return humanOwned(argv);
};

const RULES: Readonly<Record<Seat, (argv: Argv) => Decision>> = {
  persona: (argv) => {
    const action = outsidePersona(argv);
    return action === undefined
      ? allow
      : deny(`agent-company: personas do not run "${action}". Report what is needed to the chief of staff instead.`);
  },
  chief: (argv) => {
    const action = humanOwned(argv);
    return action === undefined ? allow : ask(`agent-company: a human owns this step (${action}).`);
  },
};

export const decideBash = (seat: Seat, command: string): Decision => strictest(parseCommands(command).map(RULES[seat]));
