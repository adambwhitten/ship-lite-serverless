---
name: project-brief
description: Give a short, grounded "where are we" on this project. Use at the start of a session, when someone asks what's going on, what changed, who is working on what, or before picking up someone else's work.
---

# Project brief

Read, in this order, and stop reading once you can answer:

1. `docs/CURRENT-STATE.md` and the newest entries in `docs/DECISIONS.md`.
2. Every `docs/handoffs/*.md` (note each file's last commit date with `git log -1 --format=%cr -- <file>`).
3. `git fetch --quiet`, then `git log origin/main -15 --format='%h %an %cr: %s'`.
4. Open pull requests: `gh pr list --state open --json number,title,author,headRefName,isDraft`.
5. The current branch and `git status --short`.

Then answer in under 25 lines:

- **Live / on main:** what is merged.
- **In progress:** each person, their branch or PR, and what their handoff says is next.
- **Decisions to know:** recent ones, with their status label.
- **Watch out for:** two branches touching the same area, stale handoffs (over a week old),
  anything marked Needs verification that blocks work.

Say where each fact came from (a doc, git, a PR). If sources disagree, git and GitHub win
over docs: say so and suggest fixing the doc. Do not invent anything to fill a gap.
