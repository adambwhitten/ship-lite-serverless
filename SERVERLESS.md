# Ship Lite Server-less

A copy of Ship Lite 1.5.2 that works only on the Mac it's on. It's for
locked-down machines where nothing should talk to a personal server.

## What's different from Ship Lite

**Removed:**
- Ship Lite Cloud: the server, project sync, terminal mirroring, phone pairing,
  and taking chats back from the phone.
- Lite Bots: bots, their chats, their schedules and the Lite Bots side of the
  sidebar.
- Crash reports (Sentry), error reports to Ship Studio's admin service, and
  analytics (PostHog). The code is gone, not just switched off.
- Community templates from Ship Studio's website. The built-in starters remain.
- The "Made-With" line on commits and the footer on pull requests. These are
  permanently off.
- Anything that reads or copies Ship Studio's files or Keychain entries.

**Kept:**
- Projects, the Claude Code terminal, live preview, and mobile preview (the
  Simulator and Android).
- GitHub, hosting (Vercel, Netlify, Cloudflare), the Figma bridge (Mac only),
  and installing skills and plugins.

**Separate from Ship Lite:** it has its own name, app ID, data folders and
Keychain names, so the two never share anything.

| | Ship Lite Server-less |
|---|---|
| App | `Ship Lite Server-less.app` (grey icon) |
| App ID | `com.shiplite.serverless` |
| App data | `~/Library/Application Support/ShipLite-Serverless` |
| Logs | `~/Library/Logs/ShipLite-Serverless` |
| Workspaces, plugin trust | `~/.ship-lite-serverless` |
| Keychain | `ship-lite-serverless-account-*` |

Projects still default to `~/ShipStudio`.

## Build

On the Mac that will run it: follow `BUILD-ON-THIS-MAC.md` (`bash scripts/build-here.sh`).

To use Claude Code in the app, `claude` needs to be installed and signed in on that Mac.
Chats go straight from the Mac to Anthropic, with no server in between.
