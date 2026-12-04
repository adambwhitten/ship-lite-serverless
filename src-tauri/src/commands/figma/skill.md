---
name: shiplite-figma
description: >-
  Design, edit and read Figma files through Ship Lite's figma_* tools: create
  or change frames, components, text, styles and auto layout on the canvas,
  turn a design into code, export icons as SVG, or check what a file contains.
  Use whenever the person mentions Figma, a Figma link, a frame, a component,
  a mockup or "design this in Figma".
---

# Working in Figma

Ship Lite connects to Figma through its Ship Lite Bridge plugin. It works on
whichever file the person has open in the Figma desktop app with the plugin
running, under whatever Figma account that file belongs to.

## Start

0. The tools are `figma_status`, `figma_read`, `figma_screenshot`,
   `figma_svg`, `figma_design_system` and `figma_run`, on the
   `shiplite-preview` MCP server (full names like
   `mcp__shiplite-preview__figma_status`). If you don't see them, they are
   probably deferred: search your tools for "figma" and load them. Never tell
   the person they aren't available before searching.
1. `figma_status` to see the connected files. If none, tell the person: open
   the file in the Figma desktop app and run Plugins > Development > Ship Lite
   Bridge (first time: Settings > Figma in Ship Lite).
2. If more than one file is connected, pass `file` on every call.
3. `figma_read` on the page or selection to see what exists. Read before you
   change anything.
4. Before designing, `figma_design_system` to find the file's variables,
   styles and components. Build with them.

## Designing well

- Work like a careful designer: a clear grid, consistent spacing (multiples of
  4 or 8), a small type scale, real content instead of lorem ipsum.
- Use auto layout frames for anything that stacks or repeats. Set sizing to
  hug or fill rather than fixed sizes, so the design holds up when content
  changes.
- Reuse what exists: `component.createInstance()` for existing components,
  `setBoundVariable` / `setBoundVariableForPaint` for colors and spacing,
  `textStyleId` / `fillStyleId` for styles. Only use raw values when the file
  has nothing suitable, and say so.
- Name every layer you create meaningfully ("Hero", "Card / Title"), never
  "Frame 12".
- Place new top-level work beside existing frames (find the right edge with
  `figma_read`), never on top of it.
- Make one meaningful change per `figma_run`, then `figma_screenshot` it and
  look. Fix what looks wrong before moving on: alignment, overflow, contrast,
  awkward spacing, text that wraps badly.

## figma_run essentials

The code is the body of an async function with `figma` in scope. Return
something JSON-serializable, ideally the ids of what you created.

```js
const font = { family: 'Inter', style: 'Regular' };
await figma.loadFontAsync(font);            // required before any text change
const card = figma.createFrame();
card.name = 'Card';
card.layoutMode = 'VERTICAL';
card.itemSpacing = 12;
card.paddingTop = card.paddingBottom = card.paddingLeft = card.paddingRight = 24;
card.primaryAxisSizingMode = 'AUTO';
card.counterAxisSizingMode = 'FIXED';
card.resize(320, card.height);
const title = figma.createText();
title.fontName = font;
title.characters = 'Title';
card.appendChild(title);
title.layoutSizingHorizontal = 'FILL';
return { id: card.id };
```

- Look nodes up with `await figma.getNodeByIdAsync(id)` (the file uses
  dynamic page loading; the sync versions throw).
- Load every font a text node uses before editing it, including fonts already
  on the node (`node.fontName`, or `getRangeAllFontNames` when mixed).
- Set `layoutSizingHorizontal/Vertical` only after the node is inside an auto
  layout parent.
- Colors are 0 to 1, not 0 to 255: `{ r: 0.1, g: 0.2, b: 0.9 }`.
- Library components: `await figma.importComponentByKeyAsync(key)` (the
  library must be enabled in the file).
- If something fails, read the error, fix the code and try again. The person
  can undo any change in Figma with Cmd+Z.

## Design to code

`figma_read` gives sizes, auto layout, fills, type and bound variables. Map
them to the project's existing tokens and components rather than copying
pixel values. Use `figma_screenshot` to compare, and `figma_svg` for icons and
logos.
