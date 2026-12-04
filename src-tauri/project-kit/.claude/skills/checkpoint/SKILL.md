---
name: checkpoint
description: Save a snapshot of where the current person's work stands, so they or a teammate can pick it up later. Use when someone says checkpoint, save my place, wrap up, stopping for the day, or before switching tasks.
---

# Checkpoint

The person is `$PROJECT_KIT_PERSON`, else the first name from `git config user.name`
(ask if both are empty). Their file is
`docs/handoffs/<name, lowercase>.md`.

1. Look at real state, not memory: current branch, `git status --short`,
   `git log origin/main..HEAD --format='%h %s'`, and whether the branch is pushed
   (`git rev-parse --abbrev-ref @{u}` and `git status -sb`).
2. Rewrite the handoff file (replace it, do not append) in 20 to 40 lines:

```
# <Name>: <one line on what they are doing>
Updated: <YYYY-MM-DD HH:MM>
Branch: <branch> (<pushed | only on my machine>)
PR: <link or "none yet">

## Done
## In progress
## Next
## Open questions
## Watch out for
```

3. Commit only the handoff file on the current branch with the subject
   `Checkpoint: <short summary>`. If on `main`, do not commit to it: tell the person and
   offer to create `<name>/<topic>` first.
4. Push only if the branch already tracks a remote. Otherwise say it is saved locally.

Be honest about state. Uncommitted work is "only on my machine".
