---
name: ui-polish
description: Ship Lite's rules for UI that looks finished, plus the close-up check every visual change must pass before it is shown to the user. Use whenever you add or change anything visible in the Mac app (a screen, row, button, picker, field, sidebar, dialog or Settings page), and before reporting any visual work as done.
---

# UI polish

The user judges Ship Lite against the Claude and ChatGPT desktop apps and macOS
Settings. "Works" is not the bar; "looks deliberate, tight and calm" is. Each rule
below came from something the user flagged. Don't make them flag it again.

## Rules

**Type (SF Pro via system tokens; one scale, no one-offs)**
- Page title `--font-size-h1` (28). Section heading `--font-size-h4` (15, medium).
- Row and list labels `--font-size-subhead` (14). Descriptions `--font-size-body-md` (13), muted.
- Sidebar rows, the Settings nav and any switch sitting in a sidebar use `--rail-font-size` (14).
  Group headings `--font-size-body-sm` (12, semibold, secondary).
- Small meta (timestamps, counts, shortcuts) 12. Never 11 for anything that is read.
- A control's text matches the rows around it. A 12px switch above 14px rows looks broken.

**Sizes and alignment**
- Controls: `--size-control-standard` (32) by default; compact 26 only inside dense tools.
- Sidebar rows `--rail-row-height` (34). A switch in a sidebar uses the same height.
- In one row, the field and its button are the **same height** and share a centre line.
- The right-hand controls in a card all line up on the same right edge.
- If a value is just information (a path, an email), show it as the row's description,
  not as a fake field next to a button.

**Buttons**
- One soft style: tinted fill, no outline, primary text, `--radius-8`. Use `Button`
  default; `variant="primary"` only for the one main action on a screen.
- Short verb labels: "Change", "Manage", "Add project". No "Workspace settings…" buttons
  with ellipses, no button followed by a stray "…" menu unless the menu holds real actions.

**Surfaces**
- Never box-in-box: a field inside a card has one border, a card inside a card has none.
- Rounded cards of hairline-separated rows (`settings-card` recipe). No outlined boxes
  around groups of buttons.

**Pickers**
- Choosing from a list = a menu (searchable when long), styled like the workspace menu.
  Chosen items show as tidy rows with a remove action. No checkbox lists.
- 2 to 4 fixed options = `SegmentedControl`.

**Copy**: no em dashes, no "Ship Studio", plain words.

## The close-up check (required before showing any visual work)

Thumbnails hide exactly the problems the user catches. For every screen you touched:

1. Capture it with the UI harness (`node scripts/harness-capture.mjs <id> --out <dir>`).
   Add a scenario if none reaches the state.
2. Crop to **real size**, roughly 600 to 900 px wide around the change (Python PIL or
   `sips -c H W --cropOffset Y X`). Never judge a full 2880px shot scaled down.
3. Look at the crop and check, one by one:
   - Text sizes match the rules above and match neighbouring elements.
   - Fields and buttons in a row are the same height and vertically centred.
   - Right edges and left edges line up down the card / list.
   - No double borders, no outlines around soft buttons, nothing clipped or wrapping badly.
   - Spacing between groups is generous and consistent; nothing feels cramped.
4. Check the neighbours too: a size change in a shared token (rail, buttons, fields)
   touches every screen that uses it. Capture at least the sidebar, Settings, Home
   and one dialog.
5. Only then report, and say what you looked at.

If something can't be captured (needs real data), say so instead of claiming it looks right.
