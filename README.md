<h1>
<picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/brand/team-name-dark.svg">
<img alt="Agentic Software Company" src="docs/brand/team-name.svg" width="420">
</picture>
</h1>

**One Chief of Staff, nine specialists, no ticket spam.** A small software company inside [Claude Code](https://code.claude.com): you talk to the Chief, they bring in only the people the work needs, and nothing ships without your yes.

[![CI](https://github.com/doubleppereira/agentic-software-company/actions/workflows/ci.yml/badge.svg)](https://github.com/doubleppereira/agentic-software-company/actions/workflows/ci.yml)

**[Meet them in 3D](https://doubleppereira.github.io/agentic-software-company/)** · [See an example run](https://doubleppereira.github.io/agentic-software-company/example-run.html) · [Page kit](https://doubleppereira.github.io/agentic-software-company/components.html)

<a href="https://doubleppereira.github.io/agentic-software-company/"><img src="docs/pictures/hero.jpg" alt="The Chief, an orange diamond with big eyes, stands beside the words: A software company inside Claude Code. Nine specialists peek up from below." width="100%"></a>

## Install

Needs Claude Code 2.1.295 or newer and Node 22.18 or newer.

```bash
claude plugin marketplace add doubleppereira/agentic-software-company && claude plugin install agent-company@agentic-software-company
```

Then type one line in any project:

```
/agent-company:chief add CSV export to the orders page
```

## How it works

<table>
<tr>
<td width="50%" valign="top">
<img src="docs/pictures/step-ask.webp" alt="The Chief listens">
<h3>1. You type one line</h3>
<p>The Chief reads just enough code to size the work, from a typo to a new product.</p>
</td>
<td width="50%" valign="top">
<img src="docs/pictures/step-wake.webp" alt="The Chief, one maker and QA are awake while seven colleagues sleep">
<h3>2. Only the right people wake up</h3>
<p>A small change gets one maker and QA. A typo gets nobody: the Chief does it alone.</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/pictures/step-check.webp" alt="A hopeful maker beside a sceptical QA engineer">
<h3>3. Nobody grades their own work</h3>
<p>QA gets your acceptance criteria and the diff, never the maker's explanation. "Could not verify" does not count as a pass.</p>
</td>
<td width="50%" valign="top">
<img src="docs/pictures/step-ship.webp" alt="The whole team, stacked into a building, waits for your answer">
<h3>4. You say yes, or no</h3>
<p>You approve the plan when the work is large or risky, and shipping always. Merging and deploying stay yours.</p>
</td>
</tr>
</table>

## Meet the team

| Who | What they do | When they join |
|---|---|---|
| <img src="docs/pictures/team-chief.webp" alt="" width="72"><br>**Chief of Staff** | Sizes the work, picks the team, keeps you informed | Always |
| <img src="docs/pictures/team-product-manager.webp" alt="" width="72"><br>**Product manager** | Turns a vague wish into a short brief with criteria you can test | Large or unclear work |
| <img src="docs/pictures/team-staff-engineer.webp" alt="" width="72"><br>**Staff engineer** | Picks the simplest design and cuts it into slices | Medium and large work |
| <img src="docs/pictures/team-senior-frontend.webp" alt="" width="72"><br>**Senior frontend** | Builds what people see, tests first | Screens, forms, accessibility |
| <img src="docs/pictures/team-senior-backend.webp" alt="" width="72"><br>**Senior backend** | Builds services, data and integrations, tests first | APIs, databases, command-line tools |
| <img src="docs/pictures/team-senior-sre.webp" alt="" width="72"><br>**Senior SRE** | Prepares pipelines, infrastructure and rollback plans, never applies them | Deploys and reliability |
| <img src="docs/pictures/team-technical-writer.webp" alt="" width="72"><br>**Technical writer** | Writes guides and runbooks, checked against the real software | When people will read about it |
| <img src="docs/pictures/team-qa-engineer.webp" alt="" width="72"><br>**QA engineer** | Runs the software and tries to break it. Cannot edit files, so it reports | Every change but the tiniest |
| <img src="docs/pictures/team-code-reviewer.webp" alt="" width="72"><br>**Code reviewer** | Reads the diff cold, for bugs and upkeep | Medium and large work |
| <img src="docs/pictures/team-security-engineer.webp" alt="" width="72"><br>**Security engineer** | Looks for what an attacker would use | Login, money, personal data, whatever the size |

## Why it stays pleasant

- **Quiet trackers**: at most one comment per ticket, edited in place, or none at all.
- **Documents worth reading**: plans, reports and guides are designed HTML pages, not Markdown.
- **A guard on commands**: specialists cannot push, merge or deploy. It stops honest mistakes and is not a sandbox. [What is enforced, and what is not](https://doubleppereira.github.io/agentic-software-company/#enforced).
- **Honest about price**: more agents cost more, so small work stays small. [What three real runs cost](https://doubleppereira.github.io/agentic-software-company/#cost).

## Develop

```bash
npm install
npm run check
claude --plugin-dir .
```

TypeScript that Node runs directly. The plugin has no build step and no runtime dependency. Change a rule by changing its test first. After editing a page in `docs/`, run `bin/agent-company-page docs/example-run.html docs/components.html`. The 3D scene on the first page lives in `site/`: run `npm run site` after a change there.

## License

[MIT](LICENSE). The page kit includes two fonts under the [SIL Open Font License](docs/page-kit/FONT-LICENSES.txt). The first page of the website includes three.js and adapted code from [MotionSites](https://github.com/Motionsites-AI/claude-skill), both [MIT](docs/home/LICENSES.txt).
