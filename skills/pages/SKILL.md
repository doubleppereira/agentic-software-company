---
name: pages
description: Writes documents for people as designed HTML pages instead of Markdown, with one shared look, light and dark, phone and print. Use when creating a plan, spec, report, decision record, runbook, guide or docs site, or when editing a page that loads page-kit/page.css.
allowed-tools: Bash(agent-company-page *)
---

# Pages

You write plain semantic HTML. The page kit supplies the look, the contents list and the copy buttons.

**HTML** for anything a person reads to learn or decide. **Markdown** stays for files that a tool finds by name or renders itself: `README.md`, `CHANGELOG.md`, `CLAUDE.md`, `AGENTS.md`, skills, agents, pull requests and tickets. If the project already builds its docs with a tool, use that tool's format.

## Write

1. Copy [template.html](${CLAUDE_SKILL_DIR}/template.html) to its place, `docs/<name>.html` unless the project says otherwise. Point its three `page-kit/` links at one shared kit folder per docs root.
2. Open with the conclusion in the lede. Give each section a heading that states its point, and each fact one home.
3. Pick the component that fits the content. Plain paragraphs, lists and tables are already styled and are often the best choice.
4. Run `agent-company-page <file>`. It adds the kit and checks the page. Fix what it reports until every page says `ok`.
5. Look at the page when you have a browser tool, once wide and once at 375px.
6. Show it as one file that needs no other, because previews such as the one in the Claude app load a single file: `agent-company-page --single <page> <out>`, with `<out>` outside the docs, for example in `.agent-company/`. Link that file, and name the source next to it.

Escape `<` and `&` in text copied from tickets, logs or code.

## Components

| Content | Markup |
|---|---|
| Page opening | `<header class="cover">` with `<h1>` and `<p class="lede">` |
| Status, owner, date | `<dl class="facts">` with `<div><dt>…</dt><dd>…</dd></div>` |
| Criteria with proof | `<ul class="checks">` with `<li data-state="todo">`, also `pass`, `fail`, `unverified`. First `<p>` the criterion, second `<p>` the proof |
| Order matters | `<ol class="steps">` with `<li><h3>…</h3><p>…</p></li>` |
| Something the reader must not miss | `<div class="note">`, with `data-tone="decision"` or `data-tone="risk"` |
| Options compared | `<div class="options">` with one `<article>` each, `data-chosen` on the pick |
| Two to four key numbers | `<dl class="figures">` with `<div><dt>…</dt><dd>…</dd></div>` |
| Who does what | `<ul class="team">` with `<li data-job="make">`, also `lead`, `plan`, `check` |
| Several pages | `<nav class="site">` first in the cover, `aria-current="page"` on the open one |
| Depth most readers skip | `<details><summary>…</summary>…</details>` |

See each one with its code in [components.html](${CLAUDE_SKILL_DIR}/../../docs/components.html).

If the project has a brand or design system, put it in `page-kit/brand.css` and link it after `page.css` on every page. Override the variables at the top of `page.css` there. The command never touches that file, and overwrites the rest of the kit.
