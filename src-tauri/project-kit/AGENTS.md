# {{project_name}}

Rules for anyone working in this repository, person or agent. Keep this file short.
Project knowledge lives in `docs/` (start with `docs/README.md`).

## Who you are working for

The person at the keyboard is `$PROJECT_KIT_PERSON`. If that is empty, use the first
name from `git config user.name`, and ask if both are empty. Their handoff file is
`docs/handoffs/<their name, lowercase>.md`. Never assume who someone is from the agent
account in use: several people may share one. New here? Read `docs/SETUP.md`.

## Branches

- Start every piece of work from an up-to-date `main`, on a branch named
  `<name>/<topic>` (for example `adam/footer-links`).
- Branching off another branch is fine. Everything reaches `main` through a pull request.
- Never commit straight to `main`.
- Anyone can merge. Whoever merges owns the merge: use the `merge-to-main` skill.

## Merging into main

1. Fetch, then bring the latest `origin/main` into the branch first, so conflicts are fixed
   on the branch and never on `main`.
2. Fix mechanical conflicts yourself (imports, lockfiles, formatting) and list them.
3. Stop on real conflicts, where two people changed the same thing in different ways.
   Show both versions in plain words and ask: keep mine, keep theirs, or combine. Then
   write a short, plain message the person can paste to the other author, for example:
   "Hey, your footer change and mine both touch the newsletter signup. Yours moves it
   above the socials, mine makes it one line. Which one should win?"
4. Run the build and checks. Merge only when they pass.

## Force pushes

Allowed, but always stop first. Say plainly what will happen: which commits on the remote,
by whom, would be lost (`git log HEAD..origin/<branch> --format='%h %an %s'`). Ask before
running it. On `main`, say clearly that everyone builds on `main`.

## Sanity

This project uses one Sanity dataset: `{{sanity_dataset}}`, which is production. Before
any write to Sanity (content, documents, schema deploys, imports), ask:
"Do you want to deploy this to Sanity?" and wait for a yes.

## Writing commits, pull requests and docs

- Write like a developer on the team. No AI attribution anywhere: no `Co-Authored-By`
  lines for an AI, no "Generated with" footers, no mention of an AI in commits, pull
  requests, docs or meeting notes.
- Commit subject: what changed, in plain words. Body: why.
- Never use em dashes.

## Knowledge and status labels

Every fact in `docs/` carries one of: **Approved**, **Proposed**, **Needs verification**,
**Superseded**. Only a person marks something Approved. Never guess; write
"Needs verification" instead.

- `docs/PROJECT.md`: client, goals, scope, people.
- `docs/DECISIONS.md`: numbered decisions (D-001, D-002, ...).
- `docs/CURRENT-STATE.md`: what is merged and live.
- `docs/meetings/`: meeting notes, with passwords and keys removed.
- `docs/handoffs/<name>.md`: each person's latest snapshot.

Skills: `project-brief`, `checkpoint`, `handoff`, `process-meeting`, `merge-to-main`.
