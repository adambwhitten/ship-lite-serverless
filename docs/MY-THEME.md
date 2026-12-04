# Theme: colors and fonts

The app is themed to feel like a native macOS app: San Francisco type and the
macOS dark-appearance system colors.

## Where to edit

| You want to change… | Edit | Example |
| --- | --- | --- |
| A color everywhere (e.g. the blue) | `src/styles/global/tokens-core.css` → the `Apple system colors` block | `--color-system-blue: #0a84ff;` |
| What a color is *used for* (e.g. make primary buttons green) | `src/styles/global/tokens-semantic.css` | `--accent-active: var(--color-system-green);` and its `--accent-active-rgb` |
| Fonts | `tokens-core.css` → `Fonts` block | `--font-family-sf`, `--font-family-sf-mono` |
| Text sizes | `tokens-semantic.css` → `--font-size-*` roles (numbers live in `tokens-core.css`) | `--font-size-body-md: var(--font-size-13);` |
| Corner rounding | `tokens-semantic.css` → `--radius-control`, `--radius-card` | |
| Terminal colors / font | `src/components/terminal/terminalTheme.ts` (xterm can't read CSS variables) | |
| Code editor syntax colors | `src/lib/codemirror.ts` → `ghDarkHighlight` | |

Rule of thumb: **core = the paint, semantic = where the paint goes.** Feature
stylesheets only use semantic tokens, so you rarely need to touch them.

## Key roles

| Role | Meaning | Current value |
| --- | --- | --- |
| `--surface-app` | Window background | `#1e1e1e` |
| `--surface-panel` | Sidebars, cards | `#252525` |
| `--surface-control` / `-hover` / `--surface-selected` | Buttons, hover, selection | `#2d2d2d` / `#363636` / `#464646` |
| `--text-primary` / `-secondary` / `-muted` / `-faint` | Apple label colors | white at 85% / 55% / 35% / 25% |
| `--border-default` / `-subtle` / `-strong` | Apple separators | white at 10% / 6% / 16% |
| `--accent-active` | Primary buttons, active state | systemBlue `#0a84ff` |
| `--accent-success` / `-warning` / `-error` | Status | systemGreen / systemOrange / systemRed |
| `--font-ui` | All interface text | SF Pro (`-apple-system`) |
| `--font-code` | Code, paths, shortcuts | SF Mono (`ui-monospace`) |
| `--font-rounded` | Optional friendly headings | SF Pro Rounded (`ui-rounded`) |

Some roles also have an `-rgb` twin (e.g. `--accent-active-rgb: 10, 132, 255`)
used for translucent tints. When you change one of those colors, update its
`-rgb` twin too.

## Fonts

SF Pro and SF Mono aren't bundled. The `-apple-system` and `ui-monospace`
keywords ask macOS for its own system fonts, so they track the OS version,
including optical sizing and tracking. To use a custom font instead, add an
`@font-face` in `src/styles/global/fonts.css` (font files go in
`src/assets/fonts/`) and point `--font-family-sf` at it.

## After editing

`pnpm dev:personal` hot-reloads CSS changes. Before committing, run:

```
pnpm tokens:inventory   # regenerates the token inventory after adding/removing tokens
pnpm check:patterns     # token-layer and raw-color rules
```
