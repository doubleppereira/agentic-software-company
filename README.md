# Agentic Software Company

A small software company inside [Claude Code](https://code.claude.com). You talk to one Chief of Staff. They size the work, call only the specialists it needs, have the result checked independently, and stop for you before anything ships.

**[Read the docs](https://doubleppereira.github.io/agentic-software-company/)** · [See an example run](https://doubleppereira.github.io/agentic-software-company/example-run.html) · [Page kit](https://doubleppereira.github.io/agentic-software-company/components.html)

## Install

Needs Claude Code 2.1.295 or newer and Node 22.18 or newer.

```bash
claude plugin marketplace add doubleppereira/agentic-software-company && claude plugin install agent-company@agentic-software-company
```

## Use

```
/agent-company:chief add CSV export to the orders page
```

## What you get

- **Nine specialists, called only when needed**: product manager, staff engineer, senior frontend, senior backend, senior SRE, technical writer, QA engineer, code reviewer, security engineer. A typo gets none of them.
- **Two decisions for you**: the plan, when the work is large or risky, and shipping, always.
- **Quiet trackers**: at most one comment per ticket, edited in place, or none at all.
- **Documents worth reading**: plans, reports and guides are designed HTML pages, not Markdown.
- **A guard on commands**: specialists cannot push, merge or deploy. It stops honest mistakes and is not a sandbox. [What is enforced, and what is not](https://doubleppereira.github.io/agentic-software-company/#enforced).

## Develop

```bash
npm install
npm run check
claude --plugin-dir .
```

TypeScript that Node runs directly. No build step, no runtime dependency. Change a rule by changing its test first. After editing a page in `docs/`, run `bin/agent-company-page docs/*.html`.

## License

[MIT](LICENSE). The page kit includes two fonts under the [SIL Open Font License](docs/page-kit/FONT-LICENSES.txt).
