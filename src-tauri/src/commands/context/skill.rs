//! The `shiplite-context` skill: tells the agent where a project's private
//! outside context lives and when to use it.

pub fn skill_markdown() -> String {
    r#"---
name: shiplite-context
description: Use this project's private outside context — client meeting transcripts, pasted emails and notes, screenshots of feedback, briefs and documents, and links — whenever the user mentions a meeting, an email, the client, what someone said or sent, feedback, a screenshot, requirements, a decision or an action item; when they ask to "catch up"; or before starting a change that client context may have shaped. Also use to keep the project brief up to date.
---

# Project context (Ship Lite)

Ship Lite keeps everything about this project that isn't in the code in
`.shiplite/context/`. This folder is **private**: it is git-ignored and must
never be committed, pushed, or quoted into committed files, commit messages or
pull requests.

## What is there

- `INDEX.md` — every item, newest first: date, type, title, people, one-line
  gist. **Read this first.**
- `YYYY-MM-DD-<title>.md` — one per item. Frontmatter has `type`:
  - `meeting` — Wispr Flow summary, notes and full `## Transcript`
    (`**[hh:mm:ss] Speaker:** text`), or a dropped transcript.
  - `note` — pasted text: an email, a Slack thread, notes (`## Content`).
  - `link` — a URL. Open it with your own tools if you need what's behind it.
  - `image` / `file` — a screenshot or PDF in `files/` (see `attachment`),
    with a written `## Summary`. **Open the original** (read the image/PDF)
    whenever exact wording, layout or numbers matter — the summary is a guide,
    not the source of truth.
- `PROJECT-BRIEF.md` — the living record of the project: Goals, Requirements,
  Decisions, Open questions, Action items, People.

If the Ship Lite agent bridge is connected you can also use the
`context_list`, `context_read` and `context_search` tools.

## How to use it

1. When a request might depend on what the client said or sent, check
   `INDEX.md`, open the relevant items, and ground your work in them. Quote
   the source (with a timestamp for meetings) when it settles a question.
2. If the context contradicts the user's request, or two items disagree, say
   so before acting — don't silently pick one.
3. Speaker names can be missing ("Speaker 2"); infer who is who from context
   and say when you're guessing.

## Catching up

When asked to catch up on one or more items:
1. Read them (and `INDEX.md` for context).
2. Reply with: what was decided or asked for, what changes for this project,
   open questions, and action items (owner — task).
3. Update `PROJECT-BRIEF.md`: add dated entries under the right headings, each
   ending with `(from: <item file>)`. Edit existing items rather than
   duplicating them; mark finished action items `[x]`.

Never move context content anywhere outside `.shiplite/context/`.
"#
    .to_string()
}
