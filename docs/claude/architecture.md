<!-- Moved out of CLAUDE.md to keep per-session context small. Content unchanged. -->

# Architecture and features

## Feature Overview

Ship Studio is a desktop app for web developers that provides:
- **Project Management** - Create new projects from templates (web + mobile starters), import repos from GitHub, register external local folders, and organize the dashboard with folders
- **AI Agent Terminal** - Integrated terminal for Claude Code, Codex, or Opencode, with multi-tab and side-by-side panes
- **Flexible Panels** - Every panel (Agent, Team, Variables, Edit, Navigator) can be dragged anywhere in the workspace rail, floated as a window, or moved to the other side of the preview. The arrangement is remembered per project, with a default new projects start from (see `docs/flexible-panels.md`)
- **Live Preview** - Responsive breakpoints, zoom, fullscreen mode, and a locale switcher for multilingual projects. The breakpoint canvas shows every breakpoint at once, side by side, each showing its whole page at an honest viewport height, with editing in whichever frame is active (see `docs/breakpoint-canvas.md`)
- **Visual Editing** - Point-and-click edit mode on the preview with a pinnable editor panel and a Webflow-style element tree (fullscreen)
- **Mobile App Preview** - Build and mirror Expo / React Native / Flutter apps on the iOS simulator inside the workspace
- **Branch Management** - Create, switch, and manage git branches
- **Pull Request Creation** - Submit PRs with AI-generated titles and descriptions
- **Merge Conflict Resolution** - Visual UI for resolving git merge conflicts
- **Site Migration** - Paste a live URL into New Project and the agent rebuilds it here, measuring every page against the original before calling it done (see `docs/site-migration.md`)
- **Snapshots & Backups** - Create and restore project snapshots (rewind)
- **Asset Management** - Upload, view, and delete files under a configurable assets folder (default `/public`)
- **Multi-Window & Hot Sessions** - Open projects in separate windows; the project rail keeps background sessions (PTYs + dev server) alive when you return to the dashboard
- **Plugins, Skills & MCP** - Extend the app with plugins; install agent skills and configure MCP servers
- **Command Palette** - Cmd+K palette; every user-facing feature registers its actions here (see "New feature → contribute commands")
- **IDE Integration** - Open projects in VS Code or Cursor with one click
- **Hosting Status** - After a push, see whether *that commit* deployed on Vercel, Cloudflare Pages or Netlify, with the build error when it didn't (see "Hosting Flow")
- **Auto-Updates** - Automatic update detection and installation

## Architecture

### Backend (Rust/Tauri)
- Commands are organized in `src-tauri/src/commands/` by domain (git, vercel, github, etc.)
- Command registration is in `src-tauri/src/lib.rs`
- Commands validate paths to ensure they're within `~/ShipStudio` directory
- Git operations use the `git` CLI with TTL-based caching (`src-tauri/src/cache.rs`)
- Vercel operations use the `vercel` CLI
- Structured logging via `tracing` crate, logs stored at `~/Library/Logs/ShipStudio/`

#### Command Modules
Command modules in `src-tauri/src/commands/`. Domains with submodules are directories:
- `git/` - Git operations (branches, status, stash, sync) with TTL caching
- `health/` - Project health checks (dependency audit, diagnostics)
- `hosting/` - Native hosting status: per-provider adapters (Vercel, Cloudflare Pages, Netlify) over one provider-agnostic model, plus credential discovery, commit lookup and build logs
- `ide/` - VS Code/Cursor launch, preview screenshots
- `plugins/` - Plugin lifecycle and storage
- `projects/` - Project CRUD: detection, metadata, dev-server config, pins, sessions, templates, UI state, window registry
- `pty/` - Pseudo-terminal spawn/stream for the embedded agent terminals
- `workflows/` - Workflows & Inbox: workflow markdown files, headless runs, filed findings, and the bundled agent skill (see `docs/workflows-inbox.md`)
- `setup/` - First-run onboarding: install, auth, status checks, mock/force modes
- `skills/` - Agent skill search and install

Single-file domains:
- `agent_bridge.rs` - Commands for the agent preview bridge (the loopback MCP server in `src-tauri/src/agent_bridge.rs` that lets the workspace agent read the preview's console/network/DOM, navigate it, and take screenshots)
- `ai.rs` - AI-powered PR title/description generation via the agent CLI
- `analytics.rs` - PostHog event tracking (API key stays in Rust; see `docs/analytics.md`)
- `assets.rs` - Assets panel file management (configurable root, default `/public`)
- `attached_libraries.rs` - Shared libraries registry (per-workspace local folders surfaced to agent sessions via the agent's additional-dir flag, e.g. Claude Code `--add-dir`)
- `claude.rs` - Claude Code binary detection and version checking
- `code.rs` - Code mode (in-app file browsing/editing)
- `conflicts.rs` - Merge conflict detection, parsing, and resolution
- `edit.rs` - Visual editor backend (mutations, committing edits back to source)
- `env.rs` - Environment variable management
- `external_projects.rs` - Registry for projects outside `~/ShipStudio`
- `folders.rs` - Dashboard project folders
- `github.rs` - GitHub CLI integration (auth status, push, remote management)
- `i18n.rs` - Multilingual config management (Next.js Pages i18n, Astro i18n, next-intl routing.ts) via conservative string surgery — fails with Validation errors instead of guessing
- `mcp.rs` - MCP server configuration for agents
- `migration.rs` - Site migration: scaffolds a project to have a live URL rebuilt into it, writes the measuring tools into `.shipstudio/fidelity/`, and reads back the agent's status and its comparisons (see "Site Migration Flow")
- `mobile.rs` - Native mobile app preview (Expo / React Native / Flutter): simulator boot, build, launch, mirror
- `monorepo.rs` - Workspace detection for pnpm/yarn/npm monorepos
- `proxy.rs` - Preview proxy control (the proxy itself lives in `src-tauri/src/proxy/`)
- `pty_session.rs` - Long-lived backend-owned PTY sessions (e.g. mobile builds)
- `publishing.rs` - Pushing the current branch to origin, and the git-push error taxonomy
- `pull_requests.rs` - PR listing and creation via `gh` CLI
- `settings.rs` - App-level settings persistence
- `snapshots.rs` - Project snapshots / backups (rewind)
- `static_server.rs` - Static file server for plain HTML projects
- `support.rs` - In-app support requests
- `templates.rs` - Project template export/extraction
- `window.rs` - Window management helpers

### AI Features
- PR title/description generation using Claude CLI (`src-tauri/src/commands/ai.rs`)
- Frontend wrapper in `src/lib/ai.ts`
- Uses `find_claude_binary()` to locate Claude Code installation
- Gathers git diff, commit messages, branch name, and diff stats as context
- Implements 40KB max diff limit with intelligent truncation at newline boundaries
- Prompts Claude to respond in structured format (`TITLE:` / `DESCRIPTION:`)

### Frontend (React/TypeScript)
- Components are in `src/components/`
- Lib functions (Tauri invoke wrappers) are in `src/lib/`
- Main app state is managed in `src/App.tsx`
- Polling uses exponential backoff (`src/lib/polling.ts`)
- Structured logging via `src/lib/logger.ts`

#### Components Structure
`src/components/` is organized by domain — new components go in the matching folder:
- `dashboard/` - Home screen: project list/grid/cards, folders, create/import flows, settings, changelog
- `workspace/` - Workspace shell: WorkspaceView, header/sidebar, modals wrapper, the panel rail (`WorkspaceDock`, `WorkspaceLayoutMenu`), compact mode, assets panel
- `terminal/` - Agent/build terminals, dev-server logs/status, dev command modal
- `preview/` - Live preview, browser tools, device mirror (mobile), locale switcher, screenshots
- `branches/` - Git/branch UI: branches/PR tabs, conflict resolution, diff, publish controls, GitHub button
- `code/` - Code mode: viewer, file tree, code tab, health panel
- `hosting/` - The Push popover's Hosting section: the fixed-geometry row, the address rows, the connect and link-picker flows, and the Deployments panel
- `plugins/` - Plugin manager/slots/dropdown, MCP and Skills modals
- `workflows/` - Workflows list, row, editor, template picker, run history
- `inbox/` - Findings list and the report reader
- `migration/` - Site migration: the URL tab in New Project, the phase rail, the four-part status, the fidelity matrix and the comparison viewer
- `shopify/` - Shopify theme setup and store modal
- `primitives/`, `icons/`, `setup/`, `edit/`, `support/`, `CommandPalette/`, `import-project/` - pre-existing groups
- Root holds only cross-cutting files: ErrorBoundary, UpdateBanner, EducationOverlay, ConnectOverlay, AppGlobalModals, HelpModal

Shared icons are imported from `@/components/icons`, never from an internal icon module or a raw
SVG asset. Static inline SVG is prohibited in feature components; use the shared icon modules or
`src/assets/graphics/` for feature artwork. The marked dynamic `BranchGraph.tsx` exception is the
only inline SVG. See [Icons and SVG graphics](docs/design-system.md#icons-and-svg-graphics).

When a request adds an icon to a feature, always follow
[Importing a new icon](docs/design-system.md#importing-a-new-icon): process files from the temporary
`src/assets/icons/import/` inbox, convert UI artwork colours to `currentColor` without changing
transparency, move the finished asset to its owned location, register a semantic `createIcon`
export in the correct category, consume it through `@/components/icons`, and validate it.

#### Frontend Libraries
Key modules in `src/lib/` (not exhaustive — `ls src/lib` for the full list):
- `agents-management.ts` / `agent.ts` - Agent CLI detection, install state, default-agent selection
- `agentBridge.ts` - Frontend half of the agent preview bridge: executes forwarded MCP tool calls against the inspect store / preview and registers the server with the agent CLI
- `ai.ts` - AI generation wrapper for PR descriptions
- `analytics.ts` - PostHog event wrapper (every event documented in `docs/analytics.md`)
- `assets.ts` - Asset management (list, upload, delete; configurable assets root)
- `attached-libraries.ts` - Shared libraries (list/add/remove, scoped to the active workspace; `attachedLibraryDirs` feeds the terminal's `--add-dir` wiring)
- `backups.ts` / `snapshots.ts` - Snapshot create/restore (rewind)
- `branches.ts` - Branch operations and PR status management
- `claude.ts` - Claude Code detection and availability checking
- `conflicts.ts` - Conflict resolution operations
- `edit.ts` / `editControls.ts` / `inspectStore.ts` - Visual editor state and iframe protocol
- `errors.ts` - TypeScript mirror of `CommandError` + `asCommandError`/`formatCommandError` helpers
- `external-projects.ts` / `folders.ts` / `pins.ts` - Dashboard organization (external repos, folders, pinned rail)
- `fonts.ts` - Font loading utilities for the terminal
- `git.ts` - Git operations wrapper (status, commits, branches)
- `github.ts` - GitHub operations (auth, push, clone) and publishing flow
- `hosting.ts` / `hostingCopy.ts` - Hosting: the TS mirror of the Rust model, the invoke wrappers, the `deriveSectionState` reducer, and every user-facing string in the section (written to fit a 184px column — see the Hosting Flow)
- `i18n.ts` - Multilingual support: status/config wrappers, full-ISO language search, locale path helpers for the preview switcher, and agent prompt builders (translate, App Router next-intl setup, removal cleanup)
- `logger.ts` - Structured frontend logging
- `mcp.ts` / `skills.ts` / `plugins.ts` / `plugin-loader.ts` - Agent extensions and the plugin system
- `migration.ts` - Site migration: the phase/status model the panel renders, the fidelity types mirroring the capture script's report, and the prompts handed to the agent at creation and on resume
- `mobile.ts` / `androidMirror.ts` - Mobile app preview and device mirror
- `workspaceLayout.ts` / `workspaceLayoutStore.ts` / `dockDrag.ts` - Flexible panels: the layout model and its pure moves, the per-project + default persistence, and the pointer-to-drop-target maths — see `docs/flexible-panels.md`
- `previewCanvas.ts` - Breakpoint-canvas geometry and zoom maths (layout, fit scale, device heights, mount window, pointer anchoring) — see `docs/breakpoint-canvas.md`
- `polling.ts` - Exponential backoff utilities for async operations
- `project.ts` - Project metadata and file operations
- `workflows.ts` / `workflowsStore.ts` / `workflowHandoff.ts` / `workflowTemplates.ts` - Workflows & Inbox: types mirroring the Rust shapes, the store over the Tauri commands, the queue that carries a finding's prompt into a workspace terminal, and the template library the new-workflow picker is built from
- `projectSessions.ts` / `sessionRegistry.ts` / `ptySession.ts` - Hot project sessions (backend authority + frontend mirror)
- `setup.ts` - Setup wizard step definitions and integration status
- `terminalLinks.ts` - Clickable URLs in terminals (web-links addon)
- `updater.ts` - Auto-update functionality and version checking

## Shared CSS Classes (Plugin-Stable)

These classes are part of Ship Studio's public API for plugins. Plugins can use them directly without injecting their own styles. **Do not rename or remove these classes without updating the plugin starter repo.**

| Class | Defined In | Description |
|-------|-----------|-------------|
| `toolbar-icon-btn` | `base.css` | Legacy plugin-facing toolbar class. Internal React code uses `IconButton`; keep this class only for plugin compatibility. |
| `button` + `button--*` | `base.css` | Plugin-facing CSS for the semantic action family. Internal React code uses the primitives below rather than applying these classes directly. |
| `btn-primary` / `btn-secondary` | `classes-compatibility.css` | Pre-primitive names for the primary/secondary button look, kept as shims onto the same component tokens so already-installed plugins keep rendering. Product code uses `<Button variant>`. |

A set of CSS variables is also plugin-stable: `--bg-primary`, `--bg-secondary`, `--bg-tertiary`, `--text-primary`, `--text-secondary`, `--text-muted`, `--border`, `--accent`, `--action`, `--success`, `--warning`, `--error` (plus their `-rgb` companions), `--font-mono`, and `--radius`.

These names predate the layered token system. Product code must use the canonical semantic roles instead (`--surface-app`, `--surface-panel`, `--surface-control`, `--accent-active`, `--accent-error`, …); the plugin names survive as aliases onto those roles in [src/styles/global/tokens-compatibility.css](src/styles/global/tokens-compatibility.css). The authoritative list lives in `pluginStableApi` in [src/styles/global/token-manifest.json](src/styles/global/token-manifest.json), and `pnpm check:patterns` fails if any of them stops resolving. Renaming or dropping one is a breaking change for every installed plugin.
