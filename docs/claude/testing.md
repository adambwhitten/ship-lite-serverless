<!-- Moved out of CLAUDE.md to keep per-session context small. Content unchanged. -->

# Testing (full guide)

## Testing

### Looking at the UI (do this before guessing)

You can see this app. `pnpm harness` boots the **real** frontend in a browser
against a fixture backend, and `scripts/harness-capture.mjs` screenshots any
state — no Tauri build, no particular machine state, no third-party accounts.

```bash
pnpm harness &                          # 127.0.0.1:1425
pnpm harness:capture                    # ~70 PNGs + harness/shots/report.md
```

Use it whenever the question is "what does this look like", "did my change
render", or "what happens with an empty/failed/expired state" — those are
answerable directly instead of by reading components and inferring.

Two sources of coverage:

- **Scenarios** (`src/harness/scenarios/`) — states that are slow to reach for
  real: empty account, fresh machine, 24 projects, failed deploy, expired
  token, merge conflicts. Each says what to check.
- **Palette sweep** (`--commands`) — every command in the Cmd+K registry, one
  page load each. Because every feature must register there (see "New feature →
  contribute commands"), new features get coverage automatically.

**The rule:** a Tauri command with no fixture is never given a plausible
default — it is recorded, badged, and fails the run. A screenshot from a
scenario with unmocked commands is *incomplete* and is not evidence. Add the
fixture, copying the shape from the `invoke<...>` type at the real call site
including its casing.

It cannot tell you anything about Rust, and it runs in Chrome rather than
WKWebView. Full guide: [docs/ui-harness.md](docs/ui-harness.md).

### Frontend Tests (Vitest + React Testing Library)
```bash
pnpm test:run     # Run all tests once
pnpm test         # Watch mode
pnpm test:ui      # Run with Vitest UI
```

Tests are in `src/**/*.test.{ts,tsx}`. Uses official `@tauri-apps/api/mocks` for mocking Tauri IPC.

### Backend Tests (Rust)
```bash
cd src-tauri && cargo test
```

Unit tests are colocated in source files using `#[cfg(test)]` modules.

### Onboarding / Setup Wizard Testing

Onboarding is critical — it's the first thing every new user sees.

**There are two onboarding experiences**, chosen by `OnboardingRouter` (`src/components/setup/OnboardingRouter.tsx`):

- **Agent-led (default)** — Phase 0 is a five-card agent picker (Claude Code / Codex / Cursor / Opencode / Other) with install→sign-in click-through per card; "Other" opens a plain terminal for any agent CLI and persists an `external_agent` opt-in so setup checks stop requiring a managed agent. A hosting step follows (Vercel / Cloudflare / skip — persisted as the workspace `default_host`). Then Phase 1 spawns the chosen agent in a terminal with a prescriptive setup prompt (`buildGuidedSetupPrompt` in `src/lib/agentOnboarding.ts`) and it installs everything else (Homebrew/winget, Node, Git, GitHub CLI, GitHub sign-in, plus the chosen host's CLI) while a checklist verifies with the app's own `get_full_setup_status` checks. The agent drives; the app verifies — completion is decided by our checks, never by the agent's claim. (Cloudflare has no backend detection yet, so its setup is verified only in the terminal; publishing flows are still Vercel-only.)
- **Classic wizard** — the 4-step deterministic flow described below. Always one click away via the pinned "Try classic onboarding" corner button; the choice persists in `localStorage` (`shipstudio.onboardingMode`).

#### Visual testing for the agent-led flow (works on any machine)

```bash
SHIPSTUDIO_FORCE_SETUP=fresh pnpm tauri dev
```

Under mock mode the agent-led flow is fully scripted and deterministic: Phase 0 install/connect buttons flip the backend mock state after a visible beat (no real terminals), and Phase 1 plays a scripted demo agent session (`DemoAgentTerminal`) that "installs" each tool on a ~30s timeline, flipping mock items ready via `mock_mark_setup_item_ready` so the real checklist polling ticks green end-to-end. Nothing touches the host machine — this is the reliable way for any contributor to eyeball the whole flow.

Other useful scenarios: `SHIPSTUDIO_FORCE_SETUP=auth-only` (agents installed, nothing signed in — exercises Phase 0 connect), `almost-done` (only GitHub sign-in missing — short guided phase).

`SHIPSTUDIO_FORCE_ONBOARDING=1` shows the agent-led flow with **real** checks and a **real agent**. On a fully set-up dev machine the pick phase shows real agent statuses, and the guided phase always runs (the fast-forwards to celebration are deliberately disabled under this env var): the agent is spawned with a verify-only prompt, checks each installed tool, and reports back — a genuine end-to-end test of the agent interaction without a fresh machine. Real *install* runs still need a machine/VM where things are actually missing.

The classic wizard's two modes below work unchanged — click "Try classic onboarding" to reach them.

#### 1. Classic, Real Mode: `SHIPSTUDIO_FORCE_ONBOARDING=1`

```bash
SHIPSTUDIO_FORCE_ONBOARDING=1 pnpm tauri dev
```

This forces the onboarding wizard to appear but runs **real system checks**. Items show their actual status on your machine (homebrew, node, git, etc. will show as "ready" with real versions). Terminal-based installs and auth flows work normally.

How it works:
- `quick_setup_check` returns `setup_complete_cached: false` → app shows onboarding
- `get_full_setup_status` returns `all_ready: false` → onboarding stays open
- All individual item checks are real (versions, auth status, etc.)
- `mark_setup_complete` sets an in-memory flag instead of writing to disk
- After completing onboarding, background verification sees real `all_ready: true` → no redirect loop
- Next launch with the env var: onboarding shows again (nothing persisted)

Since your dev machine likely has everything installed, the wizard will auto-advance to the celebration screen. This is correct behavior — it validates the auto-advance logic works.

#### 2. Mock Mode: `SHIPSTUDIO_FORCE_SETUP=<scenario>` (for testing specific states)

```bash
SHIPSTUDIO_FORCE_SETUP=fresh pnpm tauri dev        # Nothing installed (step 1)
SHIPSTUDIO_FORCE_SETUP=auth-only pnpm tauri dev     # Tools installed, no auth (step 2/3)
SHIPSTUDIO_FORCE_SETUP=almost-done pnpm tauri dev   # Only gh_auth missing (step 2)
SHIPSTUDIO_FORCE_SETUP=both-agents pnpm tauri dev   # Everything ready → celebration
SHIPSTUDIO_FORCE_SETUP=codex-only pnpm tauri dev    # Only Codex, no Claude
SHIPSTUDIO_FORCE_SETUP=homebrew,node,git,gh,gh_auth pnpm tauri dev  # Custom: step 3
```

This uses a **mock backend** — item statuses are faked. Clicking "Install" simulates a 2-second install. However, **terminal-based items (homebrew, gh_auth, claude, codex) spawn real processes** that will fail or do unexpected things since they run against your actual system, not the mock.

**When to use which:**
| Scenario | Use |
|----------|-----|
| Testing wizard UI flow and navigation | `SHIPSTUDIO_FORCE_ONBOARDING=1` |
| Testing specific incomplete states | `SHIPSTUDIO_FORCE_SETUP=<scenario>` |
| Testing on a fresh machine (real installs) | No env var needed — onboarding shows automatically |

#### 3. Testing on a Fresh Machine (Real End-to-End)

This is the gold standard test — the true production path, no env vars, on a machine with nothing installed.

**Disposable macOS VM (recommended):** `scripts/onboarding-vm.sh` wraps the whole flow with [Tart](https://github.com/cirruslabs/tart). One-time setup instructions are in the script header (standalone Tart binary + the `macos-sequoia-vanilla` image — *vanilla*, not *base*, which ships with Homebrew preinstalled and ruins the test). Then:

```bash
./scripts/onboarding-vm.sh fresh   # build DMG if needed, boot a pristine VM with it mounted
./scripts/onboarding-vm.sh reset   # throw the used VM away; next fresh starts clean
```

VM login is admin/admin; the DMG appears under "My Shared Files → dmg" in Finder. Locally-built DMGs aren't notarized — right-click → Open. Budget ~35GB disk for the image. Clones are copy-on-write, so retest cycles are fast and always pristine.

Alternatively, on a real clean macOS install:

1. Install Xcode CLI tools: `xcode-select --install`
2. Install Rust: `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh`
3. Install the app (DMG or `pnpm tauri dev`)
4. Walk through every wizard step — verify each install/connect actually works
5. Verify the wizard auto-advances past pre-existing tools
6. Verify celebration screen appears and app loads correctly

**Checklist for fresh machine testing:**

- [ ] Step 1: Homebrew installs successfully via terminal
- [ ] Step 1: Node.js installs after homebrew completes
- [ ] Step 1: npm_fix appears only if ~/.npm has permission issues
- [ ] Step 1: "Next" enables only when all step 1 items are ready
- [ ] Step 2: Git and GitHub CLI install (batch install works)
- [ ] Step 2: GitHub auth opens browser and completes
- [ ] Step 3: Claude Code installs via terminal
- [ ] Step 3: Claude auth flow completes
- [ ] Step 3: "Next" enables when at least one agent pair is ready
- [ ] Step 3: If both agents ready, default agent selection appears inline
- [ ] Step 4: "Skip for Now" advances to celebration
- [ ] Celebration: "You're all set!" shows, auto-continues after 2.5s
- [ ] App: Projects view loads correctly after onboarding
- [ ] Re-launch: Onboarding does NOT show again (setup_complete persisted)

#### Wizard Architecture Quick Reference

The wizard has 4 steps defined in `src/lib/setup.ts` (`WIZARD_STEPS`):

| Step | ID | Items | Complete When |
|------|----|-------|---------------|
| 1 | `package-manager` | homebrew, node, npm_fix | All present items ready |
| 2 | `git-github` | git, gh, gh_auth | All 3 ready |
| 3 | `agent` | claude, claude_auth, codex, codex_auth, opencode, opencode_auth | At least 1 agent pair ready |
| 4 | `hosting` | vercel, vercel_auth | Both ready (skippable) |

Key files:
- `src/components/setup/OnboardingScreen.tsx` — wizard orchestrator
- `src/components/setup/WizardStepIndicator.tsx` — step dots
- `src/components/setup/steps/` — per-step components
- `src/lib/setup.ts` — step definitions, helpers, backend API
- `src-tauri/src/commands/setup.rs` — backend setup checks, mock/force modes
