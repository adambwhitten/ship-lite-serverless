# Build this app on this Mac

**For Claude Code:** the person you're working with wants this app built and running on
this Mac. It's a work laptop: they aren't an admin, it's managed by the company, and
security software is running. Follow the steps in order, explain each one in plain
words, and stop and ask if a step is blocked. Never try to get around a company
security control (turning off Gatekeeper, disabling security software, using sudo,
changing system settings). If something is blocked, say what and why, and stop.

## Why build it here instead of copying the app over

An app copied or downloaded onto a Mac gets marked as coming from elsewhere, and macOS
won't open it unless Apple has approved who made it. This app isn't approved that way.
An app compiled on the Mac itself never gets that mark, so it opens like any app a
developer builds for themselves.

## Step 1. Learn from the app that already works here

This Mac already runs a small app that Claude built here: a desktop widget showing
Eastern and Pacific time. Before anything else, find out how that one was built and
started, because whatever worked for it is the safest route for this one.

- Ask the person where the widget lives if you can't find it (look in `~/Applications`,
  `~/Desktop`, the home folder, and `~/Library/LaunchAgents` for something that starts
  it at login).
- Find out: what it's made of (Swift, Electron, Tauri, a web page, a script), how it was
  built, where the built app sits, how it starts, and whether macOS ever asked anything
  when it first opened.
- Write what you found under **What works on this Mac** at the bottom of this file
  before moving on.

If the widget was built a very different way (for example a Swift app built with
`swiftc` or Xcode), that tells you compiling on this Mac works. Carry on with step 2.

## Step 2. Check the tools (no admin needed for any of these)

Run each check and report what's there:

| Tool | Check | If it's missing |
|---|---|---|
| Xcode command line tools | `xcode-select -p` | `xcode-select --install` (if blocked, stop and ask) |
| Homebrew | `brew -v` | Ask the person; don't install it yourself |
| Node 22 | `node -v` shows `v22.x` | `brew install node@22` (then use `/opt/homebrew/opt/node@22/bin`) |
| pnpm | `pnpm -v` | `npm install -g pnpm` (with Node 22 active) |
| Rust | `cargo -V` | `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs \| sh -s -- -y` (installs into the home folder only), then `. ~/.cargo/env` |

If a download is refused (a proxy error, a certificate error, a timeout on
`registry.npmjs.org`, `crates.io` or `static.rust-lang.org`), the company network is
blocking it. Stop and tell the person which address was blocked.

## Step 3. Build

From this repo's folder:

```
bash scripts/build-here.sh
```

It installs the packages, builds the app (5 to 15 minutes the first time), and puts
`Ship Lite Server-less.app` in `~/Applications`. If it fails, read the error, fix what
you safely can (a missing tool, a wrong Node version), and ask the person about
anything else.

## Step 4. Open it

```
open ~/Applications/"Ship Lite Server-less.app"
```

If macOS or the security software stops it, tell the person exactly what the message
said. Don't try to get around it.

## Step 5. First run

The app walks the person through a short setup: choosing a coding agent (Claude Code is
already on this Mac), signing it in, and optionally connecting GitHub and a hosting
service. Projects are saved in `~/ShipStudio` by default; that can be changed later in
Settings.

## Step 6. Update this file

When you're done, whether it worked or not, update **What works on this Mac** below with
what you learned: which steps worked, what was blocked, any fixes, and how the widget
was built. Keep it short and factual. The next time the person wants to build an app on
this Mac, Claude will read this first and won't repeat the same mistakes.

## Updating the app later

```
git pull
bash scripts/build-here.sh
```

## What's in this app

See `SERVERLESS.md`. In short: it's a copy of Ship Lite that only works on this Mac. No
personal server, no phone app, no bots, no crash reports or analytics. Chats with
Claude go straight from this Mac to Anthropic.

---

## What works on this Mac

_Claude: fill this in (steps 1 and 6). Date each entry._

- (nothing yet)
