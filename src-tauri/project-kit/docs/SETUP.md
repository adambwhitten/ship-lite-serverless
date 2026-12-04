# Joining this project

Everything the team works from is in this repository, so there is nothing extra to
install beyond your usual tools. This works the same in any editor or agent.

## 1. Get the code

```
git clone <this repository's GitHub URL>
cd <folder>
```

Then install dependencies the way `README.md` at the root says (usually `npm install`).

## 2. Put your name on your work

Your name goes on your commits and on your handoff file (`docs/handoffs/<name>.md`).
Set it for this repository:

```
git config user.name "Your Name"
git config user.email "you@example.com"
```

Use the email on your GitHub account so GitHub links your commits to you. If you share an
agent account with someone, that's fine: the name above is what identifies you.

## 3. Your agent

- **Claude Code** reads `CLAUDE.md`, which loads `AGENTS.md`. Skills in `.claude/skills/`
  and the safety check in `.claude/hooks/` load on their own. When it asks whether to
  trust this project's settings, say yes. The safety check needs Node.js.
- **Cursor, Codex and others** read `AGENTS.md`. Ask them to follow it, and to read the
  skill files in `.claude/skills/` when you want a checkpoint, handoff or merge.

## 4. How we work

Read `AGENTS.md`. The short version:

- Start from an up-to-date `main` on a branch named `<your-name>/<topic>`.
- Open a pull request into `main`. Whoever merges checks for conflicts first.
- Ask before force pushing and before any change to Sanity.
- Before you stop for the day, run a checkpoint so the next person knows where things are.

## 5. Get up to speed

Ask your agent for a project brief (the `project-brief` skill), or read `docs/README.md`,
`docs/CURRENT-STATE.md` and the files in `docs/handoffs/`.
