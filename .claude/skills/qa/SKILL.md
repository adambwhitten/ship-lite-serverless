---
name: qa
description: Run a hands-on QA pass of Ship Lite the way a person uses it, on the Mac dev build and the phone app in the iPhone Simulator, including checks across both devices, and produce a ranked gap report. Use when the user asks for QA, a test pass, "find what's broken", "use the app like a real user", or wants a change checked end to end. Run only on request; it takes a while and uses the user's Claude plan.
---

# Ship Lite QA

Use the real app like a person would, find where it falls short, and report.
**Nothing gets fixed during a QA run.** The user picks from the report first.

The UI harness (`ui-harness` skill) covers states that are hard to reach for real
(errors, empty screens, long names). This skill covers real journeys on real builds.
For visual judgement, apply the rules in the `ui-polish` skill.

## Setup (do it, don't ask)

1. **Mac:** make sure the dev build is running ("Ship Lite - Dev", orange icon). If not,
   launch it detached as CLAUDE.md describes. Never QA the installed app, and never run
   both copies against the same project.
2. **Phone:** `bash scripts/qa/sim.sh build` (first time or after phone app changes;
   a few minutes), then `bash scripts/qa/sim.sh up`.
   The app pairs itself over the Mac's Tailscale login, so it opens straight to the
   real chat list. Only if it shows the pairing screen, get a code from the dev
   build's Settings > Cloud. It then stays paired between runs.
   Careful: it shows **real** chats. Only reply in chats the QA run created.
3. **Driving:** load the `anthropic-skills:computer-use` skill. Use it for clicks and
   typing in both the Mac app and the Simulator window. Use `sim.sh shot <file>` for
   crisp phone screenshots and `sim.sh open <link>` to jump straight to a chat.
   If AXe is installed (`which axe`), prefer `axe tap --label "<label>" --udid $(bash scripts/qa/sim.sh udid)`
   for phone taps.
4. **Safe data only:** use a throwaway project (create `qa-scratch` under the projects
   folder) and a bot named "QA bot". Never push, merge, publish, delete real projects,
   change real logins or spend money. Clean up the QA bot and project at the end.

Save everything under the scratchpad: `qa-<date>/shots/NN-<step>.png` and `qa-<date>/report.md`.

## Journeys

Pick the ones relevant to what changed, or run all of them for a full pass.
At every step take a screenshot and note anything off.

**Mac**
1. Home: open the app cold, read the home screen, open Settings and each section.
2. Lite Bots: create a bot from New Lite Bot, edit its settings, run it, approve a step
   when it asks, read the result, check the Inbox marks it read.
3. Workspaces: switch workspace from the sidebar footer, check the sidebar, bots and
   Settings follow; switch back.
4. Project: open `qa-scratch`, start a Claude Code chat, send a short request, watch the
   preview and Git panel update.

**Phone**
5. Chat list: home shows the same chats as the Mac, with the right status for each.
6. Reply: open a chat, send a message, see it arrive and the agent respond.
7. Approvals and state: a waiting chat or bot shows that it needs you; approving works.
8. Settings: appearance, server, unpair (re-pair afterwards).

**Across devices**
9. Start something on the Mac, check the phone shows it (and its working status) within
   a few seconds. Then the other way round: act on the phone, check the Mac.
10. Put the Mac chat to rest (close the tab) and check the phone still shows a sensible
    state, never a chat that "looks idle" while working or vice versa.

## What to look for

- Stuck or missing states; status that is wrong or stale on either device.
- Dead ends: a screen with no obvious next action, a button that does nothing.
- Errors, toasts, console noise, anything that needed a restart.
- Unclear wording; anything that breaks the copy rules (em dashes, jargon, "Ship Studio").
- Inconsistent type, spacing, buttons or alignment (see `ui-polish`).
- Slowness: anything over ~2 seconds without feedback.

## The report

`report.md`, ranked by how much each gap hurts a real user:

```
## 1. <short title>  (Blocker | Annoying | Polish)
Where: Mac / Phone / Both, <screen>
Steps: 1. ... 2. ... 3. ...
Expected: ...   Actual: ...
Shot: shots/07-approve.png
```

Then a short "Worked well" list, so the user knows what was covered. Publish the
report as an Artifact (screenshots included) and give the link, plus the top five
gaps in the chat. Ask which to fix. Don't fix anything until they choose.
