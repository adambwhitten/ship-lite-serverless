# Ship Lite Development Guidelines

**Ship Lite** is a personal fork of Ship Studio: a macOS Tauri v2 app (React/TS in `src/`,
Rust in `src-tauri/src/`) for running coding agents next to a live preview of a project.
This file is kept short on purpose. Detail lives in `docs/claude/` (map at the bottom):
read the relevant doc when a task touches that area, not up front.

## The loop (dev → check → ship)

| | Installed app | Dev build |
|---|---|---|
| Run | `/Applications/Ship Lite.app` | `bash scripts/dev-personal.sh` |
| Name / icon | "Ship Lite", standard icon | "Ship Lite - Dev", orange icon |
| Config | `src-tauri/tauri.conf.json` (`com.shiplite.app`) | + `src-tauri/tauri.dev.conf.json` |
| App state | `~/Library/Application Support/ShipLite` | `~/Library/Application Support/ShipLite-Dev` |
| Logs | `~/Library/Logs/ShipLite` | `~/Library/Logs/ShipLite-Dev` |

1. **Edit in the dev build.** Frontend changes hot-reload; Rust changes need the dev build
   restarted (`pkill -f target/debug/ship-lite`, then relaunch). Launch it *detached*
   (`nohup python3 -c "import os;os.setsid();os.execvp('bash',['bash','scripts/dev-personal.sh'])" >~/Library/Logs/ShipLite-Dev/dev-launch.log 2>&1 &`),
   not as an agent background task, which dies with the agent's session.
2. **See it** with the UI harness when the question is visual: `pnpm harness` (port 1425),
   then `node scripts/harness-capture.mjs <scenario-id-prefix>` → `harness/shots/<id>.png`.
   Add a scenario in `src/harness/scenarios/` (use `openSelector`/`steps`/`command`) rather
   than describing UI from code. Crop big shots with `sips -c H W --cropOffset Y X`.
   Any visible change follows the `ui-polish` skill (`.claude/skills/ui-polish`): its
   rules, and its close-up check at real size before the work is shown. For an
   end-to-end pass on the real Mac build and the phone app (iPhone Simulator), use the
   `qa` skill; it reports gaps and fixes nothing until the user picks.
3. **Check:** `pnpm check:fast` (format, tokens, types, patterns, em-dash, related tests,
   Rust). Quiet when fine. Uses Node 22 and ignores the pre-existing failures in
   `scripts/known-test-failures.txt`, so anything it reports is new. `--all` for the full
   suite; `--all --update-baseline` after deliberately fixing old failures.
4. **Changelog** (rule below), then **ship:** `pnpm ship`. It refuses if the newest
   changelog entry doesn't match the version, runs the checks, then runs
   `scripts/install-app.sh` *detached*. Agents usually run inside Ship Lite's own
   terminal, and the install quits Ship Lite, which ends the agent's session: say
   everything that matters *before* running it. Log: `~/Library/Logs/ShipLite/install.log`.

Notes:
- Both copies share workspace logins (`~/.ship-lite/accounts`, Keychain `ship-lite-account-*`),
  projects (`~/ShipStudio`) and plugin trust (`~/.ship-lite/plugin-trust.json`). App state is
  separate. Don't run both copies against the same project at once.
- Nothing is shared with Ship Studio: Ship Lite's data lives under `~/.ship-lite`, Keychain
  `ship-lite-account-*` and each project's `.shiplite/`, copied once from Ship Studio's names by
  `src-tauri/src/separation.rs`. Never read or write `~/.ship-studio` or `.shipstudio/` again.
- There is no updater: nothing replaces this build except `pnpm ship`.
- Use Node 22 for tests (`/opt/homebrew/opt/node@22/bin`). The default Node 25+ breaks
  `localStorage` in jsdom and fails hundreds of tests that are fine.

## Changelog rule

Every change that ships to the installed app gets a line in Ship Lite's own changelog:
`CHANGELOG` in `src/components/dashboard/Changelog.tsx` (newest first; shown in
Settings → About and the sidebar's Changelog link). Add it *before* `pnpm ship`. A release
with user-visible changes bumps the version (package.json, src-tauri/Cargo.toml,
src-tauri/tauri.conf.json, then `cargo check` to refresh Cargo.lock) and gets a dated entry.
History starts at 1.0.0 (2026-10-13).

Write changelog lines grounded (only what actually changed), human, as plain and
non-technical as possible, and short. No file paths or implementation detail.
**Never use em dashes**, in the changelog or any UI copy. No mention of Ship Studio in the UI.

## Design direction

Apple-native (SF Pro / SF Mono via system font tokens; macOS colours), borrowing from the
Claude and ChatGPT desktop apps: two-pane Settings (`dashboard/settings/SettingsLayout`),
rounded cards of hairline rows, single-border fields (never box-in-box), soft keycaps.
The brand flag pattern (`BrandPattern mode="tile"`, cells cut from the logo) appears only
on the splash, Workspace Settings (`ModalFrame pattern`) and the Settings sidebar.

## Core principles

- **Never assume data.** Show only what is reliably known (returned by an API, saved by a
  real operation). Never construct URLs or infer state from a folder existing. If unknown,
  hide the field, show a neutral state, or redesign so the UI doesn't need it.
- Project metadata: `.shiplite/project.json` (last_opened, hosting link). Deployment state
  is fetched per commit, never cached in the repo.

## Rules CI and review enforce

Full examples: `docs/claude/patterns.md`. `pnpm check:patterns` / `check:loc` catch most.

- Modal → `<ModalFrame>`; open state via `useModal('id')` / `useOpenModal()`, never new
  `show*/open*` state in App.tsx. Spinner → `<Spinner>`.
- Buttons → `Button` / `IconButton` / `ToggleButton` / `MenuButton` / `SplitButton` /
  `TextButton`; tabs → `Tabs`; in-place choice → `SegmentedControl`. No per-domain button
  classes. Raw `<button>` only for geometry controls, primitive internals, rich cards.
- Workspace panel → `DockablePanel` + `dockSlotId` (`PANEL_META`/`DEFAULT_LAYOUT` in
  `lib/workspaceLayout.ts`); never position a panel yourself.
- Async state → `useAsyncState` / `useInvoke`; raw `invoke` only in `src/lib/*` wrappers.
- Clipboard → `useCopyToClipboard`. Polling → `usePolling({ enabled })`, gated on
  `useWindowFocused()` when it spawns processes or hits the network. Toasts →
  `useOptionalToast()`, no `onToast` props.
- CSS: tokens only (no raw hex, px spacing, z-index, durations); undefined `var()` fails CI;
  feature-prefixed `@keyframes`; files under `src/styles/{global,features,modes,components}`.
  A CSS file is imported once (index.css *or* a component, not both). New token → the right
  layer per `src/styles/global/token-manifest.json`; then `pnpm tokens:inventory`.
- Static inline styles fail CI; use a class.
- Icons from `@/components/icons` only; no inline SVG in feature components.
- Rust command: `Result<T, CommandError>`, `validate_project_path()` on user paths,
  `run_with_timeout` for CLIs, `#[tracing::instrument]`, register in `lib.rs`.
- Every user-facing feature registers Cmd+K commands via `useCommands` (`domain.verb` ids,
  failures → toast, destructive → confirm). See `src/commands/useAppCommands.tsx`.
- Plugin-stable CSS API (don't rename): `toolbar-icon-btn`, `button`/`button--*`,
  `btn-primary`/`btn-secondary`, and the legacy vars listed in `token-manifest.json`
  `pluginStableApi`.

## Security notes

- Plugins live inside projects, so they are untrusted until allowed: the backend only
  returns a bundle the user allowed (`commands/plugins/trust.rs`, hash-pinned). Never add a
  path that loads plugin code without that check.
- Local servers bind 127.0.0.1 only; the agent bridge requires its token.
- Secrets go in the Keychain via stdin, never argv or logs.

## Known gotchas

- CSP must stay `null` (xterm injects font styles; WebKit blocks them in release builds).
- The HTML `hidden` attribute loses to any `display:` rule; add `[hidden] { display: none }`.
- Session/IDE: an agent in Ship Lite's terminal dies when Ship Lite quits (see `pnpm ship`).

## Docs map (read on demand)

- `docs/claude/architecture.md`: feature list, backend command modules, frontend folders and libs.
- `docs/claude/flows.md`: publishing, hosting, PRs, workflows, site migration, breakpoint canvas, i18n, conflicts.
- `docs/claude/patterns.md`: every rule above with code examples, and the "out" patterns.
- `docs/claude/testing.md`: UI harness, unit tests, onboarding/setup testing (mock modes, VM).
- `docs/claude/upstream-releasing.md`: Ship Studio's release process (not used here).
- Also: `docs/ui-harness.md`, `docs/flexible-panels.md`, `docs/breakpoint-canvas.md`,
  `docs/site-migration.md`, `docs/workflows-inbox.md`, `docs/design-system.md`, `docs/MY-THEME.md`.
