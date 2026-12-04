#!/usr/bin/env bash
# Run the Ship Lite Server-less dev build.
# - Its own name and identifier (src-tauri/tauri.dev.conf.json).
# - Uses Node 22 (Homebrew keg) without changing the system default node.
# - Debug builds keep their state in
#   ~/Library/Application Support/ShipLite-Serverless-Dev.
# - The agent bridge is disabled by default so a dev run never rewrites the
#   preview MCP entry another copy registered.
set -euo pipefail
cd "$(dirname "$0")/.."

export PATH="/opt/homebrew/opt/node@22/bin:$PATH"

# When launched from inside a Claude Code session, don't hand that session's
# markers (CLAUDECODE, CLAUDE_CODE_SESSION_ID, …) to every agent the app spawns:
# they make those agents think they're nested (e.g. transcript saving turns off).
for var in $(env | grep -oE '^(CLAUDECODE|CLAUDE_CODE_[A-Z_]+|CLAUDE_PID|CLAUDE_EFFORT)=' | tr -d '='); do
  unset "$var"
done

export SHIPSTUDIO_DISABLE_AGENT_BRIDGE="${SHIPSTUDIO_DISABLE_AGENT_BRIDGE:-1}"
exec pnpm tauri dev --config src-tauri/tauri.dev.conf.json "$@"
