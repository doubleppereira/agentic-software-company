import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { decideBash } from "../src/guard/bash-policy.ts";

const verdict = (seat: "persona" | "chief", command: string) => decideBash(seat, command).kind;

const assertAll = (seat: "persona" | "chief", expected: string, commands: readonly string[]) =>
  commands.forEach((command) =>
    it(`${expected}: ${command.replaceAll("\n", "\\n")}`, () => assert.equal(verdict(seat, command), expected)),
  );

describe("personas never publish work", () => {
  assertAll("persona", "deny", [
    "git push",
    "git push origin feature",
    "git push --force origin feature",
    "git -C /repo push origin main",
    "git -c user.name=x push origin main",
    'git push origin "main"',
    "/usr/bin/git push",
    "npm test && git push",
    "npm test; git push",
    "npm test\ngit push",
    "npm test | git push",
    "(git push)",
    "echo $(git push)",
    'echo "$(git push)"',
    'echo "`git push`"',
    "GIT_TRACE=1 git push",
    "env A=1 git push",
    "timeout 30 git push",
    "nice -n 10 git push",
    "env -i git push",
    "xargs -n1 git push",
    "command git push",
    "bash -c 'git push'",
    'sh -lc "cd x && git push"',
    "eval 'git push'",
    "if true; then git push; fi",
  ]);
});

describe("personas only read from GitHub", () => {
  assertAll("persona", "deny", [
    "gh pr merge 1",
    "gh -R o/r pr merge 1",
    "gh --repo=o/r pr merge 1",
    "gh pr create --fill",
    "gh pr comment 1 --body x",
    "gh issue comment 1 --body x",
    "gh issue close 1",
    'gh api -X PUT "repos/o/r/pulls/1/merge"',
    "gh api --method=POST repos/o/r/issues",
    "gh api repos/o/r/issues -f title=x",
    'gh api graphql -f query="mutation{mergePullRequest}"',
    "gh workflow run deploy.yml",
    "gh api repos/o/r/issues --field title=x",
    "gh api repos/o/r/issues --raw-field=title=x",
    "gh api repos/o/r/issues --input body.json",
    "gh -R o/r api graphql -X GET",
    "gh",
  ]);
  assertAll("persona", "allow", [
    "gh pr view 1 --json title",
    "gh pr list",
    "gh pr status",
    "gh issue list",
    "gh issue status",
    "gh run list",
    "gh run watch 9",
    "gh workflow view ci.yml",
    "gh workflow list",
    "gh release view v1",
    "gh release list",
    "gh repo view o/r",
    "gh repo list o",
    "gh label list",
    "gh search commits foo",
    "gh search issues foo",
    "gh search prs foo",
    "gh search repos foo",
    "gh api repos/o/r/contents/a-f",
    "gh -R o/r pr diff 1",
    "gh pr checks 1",
    "gh issue view 12",
    "gh run view 9 --log-failed",
    "gh search code foo",
    "gh auth status",
    "gh api repos/o/r/pulls/1",
    "gh api -X GET repos/o/r/pulls -f state=open",
  ]);
});

describe("personas never discard someone else's uncommitted work", () => {
  assertAll("persona", "deny", ["git stash", "git reset --hard", "git clean -fd"]);
});

describe("personas leave the human's desktop alone", () => {
  assertAll("persona", "deny", [
    "open -a Numbers orders.csv",
    "open report.html",
    "xdg-open report.html",
    "osascript -e 'tell application \"Numbers\" to quit saving no'",
    "/usr/bin/osascript script.applescript",
    "sleep 2; osascript script.applescript",
    "timeout 20 osascript script.applescript",
    "killall node",
    "pkill -f server.js",
  ]);
  assertAll("persona", "allow", ["kill 4312", "kill $SERVER", "pgrep -lx Numbers", "grep -rn open src", "npx playwright test"]);
  assertAll("chief", "allow", ["open .agent-company/orders.html"]);
});

describe("personas never deploy or publish", () => {
  const verbs = {
    terraform: ["apply", "destroy", "import"],
    tofu: ["apply", "destroy", "import"],
    kubectl: ["apply", "create", "delete", "edit", "patch", "replace", "rollout", "scale", "drain"],
    helm: ["install", "upgrade", "uninstall", "rollback"],
    docker: ["push"],
    npm: ["publish", "unpublish"],
    pnpm: ["publish"],
    yarn: ["publish"],
    cargo: ["publish"],
  };
  const deploys = Object.entries(verbs).flatMap(([program, list]) => list.map((verb) => `${program} ${verb} x`));
  assertAll("persona", "deny", deploys);
  assertAll("chief", "ask", deploys);
  assertAll("persona", "deny", [
    "terraform apply -auto-approve",
    "terraform -chdir=infra destroy",
    "kubectl delete pod x",
    "kubectl -n prod apply -f x.yml",
    "kubectl --namespace prod --context eu --kubeconfig f delete pod x",
    "helm --kube-context eu upgrade api ./chart",
    "npm --prefix web publish",
    "pnpm --dir web publish",
    "helm upgrade api ./chart",
    "npm publish",
    "pnpm publish",
    "docker push repo/image",
  ]);
  assertAll("persona", "allow", ["terraform plan", "kubectl get pods", "helm template ./chart", "npm run build"]);
});

describe("ordinary work is untouched", () => {
  const commands = [
    "npm test",
    "git status",
    "git commit -m 'docs: explain gh pr merge policy'",
    'git commit -m "docs: never git push; ask first"',
    "git commit -m \"docs: run \\`git push\\` by hand\"",
    "git log --grep push",
    "echo git push",
    "rg 'git push' docs",
    "cat <<'EOF' > notes.md\ngit push\ngh pr merge 1\nEOF",
    "",
  ];
  assertAll("persona", "allow", commands);
  assertAll("chief", "allow", commands);
});

describe("the chief pushes branches but asks before anything a human owns", () => {
  assertAll("chief", "allow", [
    "git push -u origin feat/main",
    "git push origin HEAD:refs/heads/feature",
    "git push origin fix-fd",
    "git push --no-verify -u origin feature",
    "git push --follow-tags origin feature",
    "git push -o ci.skip origin feature",
    "git push --push-option ci.skip origin feature",
    "git push --receive-pack x origin feature",
    "git push origin feature/refs/heads/main",
    "gh pr view 1",
    "gh run list",
    "gh api -X GET repos/o/r/pulls",
    "git push origin feature && echo back to main",
    "gh pr create --fill",
    "gh pr ready 4",
    "gh api repos/o/r/pulls/1",
  ]);
  assertAll("chief", "ask", [
    "git push",
    "git push origin",
    "git push origin main",
    "git push origin HEAD",
    "git push -u origin @",
    "git push origin $BRANCH",
    'git push origin "$(git branch --show-current)"',
    "git push origin 'refs/heads/*'",
    "git push origin HEAD:master",
    "git push origin HEAD:refs/heads/main",
    "git push origin feature main",
    "git push -f origin feature",
    "git push --force-with-lease origin feature",
    "git push --force-with-lease=feature origin feature",
    "git push origin +feature",
    "git push origin trunk",
    "git push -uf origin feature",
    "git push -fu origin feature",
    "git push -d origin feature",
    "git push --prune origin feature",
    "git push -o ci.skip origin",
    "git push --exec x origin",
    "git --git-dir x --work-tree y --namespace z push origin main",
    "git push --all origin feature",
    "git push --mirror origin feature",
    "git push --all origin",
    "git push --mirror origin",
    "git push origin --delete feature",
    "git push origin :feature",
    "gh pr merge 1",
    'gh pr merge 1 --subject "x" --admin',
    "gh -R o/r pr merge 1",
    "gh api -X PUT repos/o/r/pulls/1/merge",
    "gh api graphql -f query=x",
    ...["create", "delete", "edit"].map((verb) => `gh release ${verb} v1`),
    ...["run", "enable", "disable"].map((verb) => `gh workflow ${verb} ci.yml`),
    ...["delete", "edit", "archive", "rename"].map((verb) => `gh repo ${verb} o/r`),
    "gh --hostname ghe.example pr merge 1",
    "terraform apply",
    "npm publish",
  ]);
});

describe("decisions explain themselves", () => {
  it("tells a persona to report back instead", () => {
    const decision = decideBash("persona", "git push");
    assert.match(decision.kind === "deny" ? decision.reason : "", /git push.*report/i);
  });
  it("names only the subcommand, not the arguments", () => {
    const decision = decideBash("persona", "gh pr comment 1 --body secret");
    assert.match(decision.kind === "deny" ? decision.reason : "", /"gh pr comment"/);
  });
  it("names the gated action when asking the human", () => {
    const decision = decideBash("chief", "gh pr merge 1");
    assert.match(decision.kind === "ask" ? decision.reason : "", /gh pr merge/);
  });
  it("lets the strictest command in a chain win", () => {
    assert.equal(verdict("chief", "git push origin feature && gh pr merge 1 && ls"), "ask");
  });
});
