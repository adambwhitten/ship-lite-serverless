<!-- Moved out of CLAUDE.md to keep per-session context small. Content unchanged. -->

# Feature flows

## Common Patterns

### Publishing Flow
1. User clicks Push in `PublishBranchDropdown`
2. `publish_branch` commits any pending changes and pushes the **current** branch to origin
3. Whatever the project's host does next is the host's business — we push, we don't deploy

That last point is the change: publishing used to push `HEAD:staging` or `HEAD:main` and then
record `{ url, state, publishedAt }` into `.shipstudio/project.json`. The state was assumed rather
than observed (a literal `"QUEUED"`), the URL was empty or assembled from the project name, and
nothing invalidated it. Deployment truth is now *asked for*, per commit, by the Hosting Flow below.

### Hosting Flow

Answers one question: **did the commit I just pushed actually deploy?**

1. `get_hosting_status` resolves the pushed commit (`origin/<branch>`), reads the project's link
   (`.vercel/project.json`, `.netlify/state.json`, or one the user picked), and asks that provider
   for a deployment **matching that SHA** — never "the most recent deployment", which answers a
   different question and is what the old plugin did
2. Credentials come from the keychain first, then the provider CLI's own login file. A rejected
   token (401 **or** 403) is `Auth::Rejected` and renders as a broken connection — never as healthy,
   and never as data
3. `deriveSectionState` (`src/lib/hosting.ts`) folds auth, link, transport and timing into exactly
   one state. Order encodes the honesty rules: nothing pushed beats everything; auth problems beat
   data; a missing deployment is only ever "not found", never "failed"
4. The row prints the provider's own status word (`status_label`) verbatim — "Ready", "Uploading",
   "Pending review" — so this and the provider's dashboard never disagree. We own the sentence
   around those words, not the words
5. Copy is written to fit: the row's two upper lines get a 184px ellipsised column with no tooltip,
   so anything longer than ~32 characters belongs on the third line, which wraps. A unit test holds
   every string to that budget and the UI harness reports anything that still overflows
6. A failure fetches its own build log and shows the error line, which is the thing people open the
   dashboard for

Verified against live accounts for all three providers, with what is observed versus assumed
recorded in [docs/internal/hosting-provider-matrix.md](docs/internal/hosting-provider-matrix.md).

### Pull Request Flow
1. User clicks "Submit for Review" on a branch
2. SubmitReviewModal opens; the merge target defaults to the project's configured default base branch (falling back to main/master)
3. On submit the modal runs the whole flow itself: commits pending changes (a failed commit aborts with a humanized error — never a PR that silently lacks the user's latest work), generates the title/description via the agent CLI when available (branch-name title as fallback), then creates the PR
4. Backend gathers git context (diff, commits, branch name) and calls Claude CLI for the summary
5. PR is created via `gh pr create`; git/GitHub failures surface through `humanizeGitError` (src/lib/errors.ts) with the branch names filled in

### Workflows Flow

1. A workflow is a markdown file at `<project>/.shipstudio/workflows/<slug>.md` — frontmatter plus an instruction body. The form in `WorkflowEditorModal` and the user's own agent (via the bundled `shipstudio-workflows` skill) write the *same* artifact; there is no API in front of it
2. Running one shells out to the user's agent CLI headless in the project dir. Read-only is enforced by the CLI (`--permission-mode plan` / `--sandbox read-only`), not merely requested — never weaken this without changing the UI copy that claims it
3. Findings come back as the last fenced ```json block in the reply, are deduped by fingerprint, and are filed to `~/ShipStudio/.shipstudio/workflows-state.json` — **never** into the project repo
4. Scheduling is one tokio tick (`workflow_scheduler.rs`), at most one run per tick, never catching up on a backlog. Nothing fires while the app is closed and every UI string says so
5. In the Inbox, "Fix in \<project\>" queues the suggested prompt (`lib/workflowHandoff.ts`), opens the workspace, and `useWorkflowHandoff` types it once a terminal exists

Full design: [docs/workflows-inbox.md](docs/workflows-inbox.md).

### Site Migration Flow

Answers one question the old `webflow-to-code` plugin never asked: **does the
rebuild still look like the site?**

1. New Project → **From a URL**. One input, whatever the site was built with.
   `init_migration` scaffolds `.shipstudio/`: the opening status, and the two
   measuring tools embedded with `include_str!` and written into the project,
   because the agent works there and cannot reach this repo
2. The agent is handed a brief (`buildMigrationPrompt`) naming the site, the
   tools, the dev server URL this project actually serves on, and the exact
   shape of `migration.json` — a real run invented three shapes when the schema
   was only described, and each one broke the panel
3. The method lives in the `shipstudio-site-to-code` skill: survey, settle the
   decisions in one batch, extract the design system from *computed* values,
   then one verified page before the rest. Tokens before pages is what makes
   the work converge; one verified page is what stops a bad structural decision
   being made twelve times
4. `site-fidelity.mjs` scores the pixel match at chosen widths. The score for a
   page is its **worst breakpoint, never a mean** — an average is precisely the
   statistic that hides a broken phone layout, and it caught one in four
   separate trial runs
5. `site-structure.mjs` says *what* differs, by reading both pages' computed
   styles. The score is a good regression signal and a poor diagnostic: one
   container 60px narrow shifts every image and lights up a tenth of the page
   while naming none of it
6. The panel reads the agent's own status file and its comparisons, and shows
   what is done, being done, not done, and waiting on the user — in that fixed
   order, present even when empty. **Resume** hands an interrupted migration
   back to a fresh agent and refreshes its tooling on the way

Full design, the trial results, and the bugs each rule came from:
[docs/site-migration.md](docs/site-migration.md).

### Breakpoint Canvas Flow

1. "Every breakpoint" is the last option in the preview toolbar's viewport control — the same segmented control as the devices — or Cmd+K → "Show every breakpoint". A pane too narrow for the icon strip gets the same list from the overflow button beside refresh
2. Each frame shows its page IN FULL at its own device width. That should be impossible — an iframe's height is the viewport it reports — so the injected script makes the page believe it is on that device instead: viewport units rewritten, root height pinned (percentage chains), and `window.innerHeight` answered with the device (JS-driven sizing, which is otherwise a runaway)
3. Exactly one frame is active: interactive, editor-bound, inspected, and what screenshots crop to. `usePreviewEditorFrame` re-binds the editor hooks by changing the ref's object identity. What the others give up is only editability — **every** frame on a canvas holds still (`ss:canvas`), because a frame here is a whole page and an animation anywhere in it repaints the lot, forever; exempting the active frame alone doubled the preview's idle CPU on a real page. A frame nobody is in is additionally told it is a background tab (`ss:passive`): `hidden` is reported and its rAF clock suspended
4. Wheel and gesture events that land on a frame never reach the app — the injected script forwards zoom gestures up with their coordinates, and hands up any wheel the page has no scroll left to spend so it pans the canvas
5. The canvas itself does not scroll. A gesture moves a **camera** (`useCanvasCamera`) which writes one composited transform per animation frame and tells React only once the gesture settles; a native scroll container put position in `scrollLeft` and forced a full layout of four live pages on every event of a pinch. Frames are `scrolling="no"` — a frame's scrollbar is subtracted from the width its media queries are evaluated at, which flipped the 1024px frame below its own breakpoint and made it measure thousands of pixels too tall
6. Everything the canvas adds is off until `ss:canvas` arrives, so the ordinary single-frame preview costs exactly what it did before
7. Full design, including the measured performance numbers and the known limits: [docs/breakpoint-canvas.md](docs/breakpoint-canvas.md)

### Languages (Multilingual / i18n) Flow
1. Cmd+K → "Languages" opens `LanguagesModal` (`useModal('i18n')`)
2. `get_i18n_status` detects the framework path: Next.js Pages Router (built-in `i18n` in next.config), Astro (`i18n` in astro.config), or App Router via next-intl (`src/i18n/routing.ts`); App Router without next-intl gets a guided one-time agent setup
3. `set_i18n_config` surgically rewrites only the `locales` array and `defaultLocale` string (sibling keys preserved); unparseable/wrapped configs and non-string locale entries fail with a `Validation` error and the UI offers an AI fallback — config is never guessed at or destroyed
4. Every agent interaction (translate, setup, removal cleanup) goes through a prompt-review step: the user sees the exact prompt, then copies it or pastes it into the terminal (nothing runs until they press Enter)
5. The preview toolbar shows a locale switcher (`PreviewLocaleSwitcher`) when 2+ locales are configured; page selection preserves the active language
6. Removal only edits config — translated files stay on disk (and Astro keeps serving locale folders), so the UI warns and offers an AI cleanup prompt

### Conflict Resolution
- Conflicts detected via `git diff --name-only --diff-filter=U`
- ConflictedFile struct contains parsed conflict blocks with context lines
- User resolves conflicts in UI by choosing "ours" or "theirs" for each block
- Resolution written back to file, then auto-staged when all conflicts resolved
- Complete merge commits with message "Resolved merge conflicts via Ship Studio"

### Integration Status
- GitHub: Check via `gh auth status`
- Vercel: Check via `vercel whoami`
- Claude: Check via `claude --version`
