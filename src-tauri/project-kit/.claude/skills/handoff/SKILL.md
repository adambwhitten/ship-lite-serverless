---
name: handoff
description: Hand the current work to a teammate. Use when someone says hand off, pass this to Emily (or anyone), I'm out tomorrow, or someone else needs to finish this.
---

# Handoff

1. Ask who is taking over, if not already said.
2. Run the `checkpoint` skill first. Under **Next**, write what the next person should do
   first, addressed to them by name.
3. Make sure every change is committed (ask before committing anything other than the
   handoff file), then push the branch (`git push -u origin <branch>`). Never force push here.
4. Open a draft pull request into `main` if there isn't one
   (`gh pr create --draft --base main --fill`), or update the existing one's description
   with a short "Handing off to <name>" section.
5. Give the person a short message they can paste in Slack, for example:
   "Hey Emily, I pushed the footer work to adam/footer. Next up is the mobile spacing,
   notes are in docs/handoffs/adam.md. Draft PR: <link>"

Write it like a person, not a report.
