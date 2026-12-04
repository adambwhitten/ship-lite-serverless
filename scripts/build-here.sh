#!/usr/bin/env bash
# Build Ship Lite Server-less on this Mac and put it in ~/Applications.
#
#   bash scripts/build-here.sh
#
# Built here, the app never gets macOS's "downloaded from elsewhere" mark, so it
# opens like any app compiled on this machine. No admin rights needed.
set -euo pipefail
cd "$(dirname "$0")/.."

# Find Node 22 (Homebrew's node@22, nvm, or whatever `node` is if it's 22).
for dir in /opt/homebrew/opt/node@22/bin /usr/local/opt/node@22/bin "$HOME/.nvm/versions/node"/v22*/bin; do
  [ -x "$dir/node" ] && export PATH="$dir:$PATH" && break
done
[ -f "$HOME/.cargo/env" ] && . "$HOME/.cargo/env"

fail() { echo "✗ $1"; exit 1; }
command -v node >/dev/null || fail "Node 22 isn't installed. See BUILD-ON-THIS-MAC.md, step 2."
node -v | grep -q '^v22\.' || fail "Node is $(node -v), it needs to be 22. See BUILD-ON-THIS-MAC.md, step 2."
command -v pnpm >/dev/null || fail "pnpm isn't installed. Run: npm install -g pnpm"
command -v cargo >/dev/null || fail "Rust isn't installed. See BUILD-ON-THIS-MAC.md, step 2."
xcode-select -p >/dev/null 2>&1 || fail "Xcode command line tools are missing. Run: xcode-select --install"

APP_NAME="Ship Lite Server-less"
BUILT="src-tauri/target/release/bundle/macos/$APP_NAME.app"
DEST="$HOME/Applications"

echo "→ Installing packages…"
HUSKY=0 pnpm install --frozen-lockfile

echo "→ Building the app (the first build takes 5 to 15 minutes)…"
pnpm tauri build --bundles app

mkdir -p "$DEST"
rm -rf "$DEST/$APP_NAME.app"
ditto "$BUILT" "$DEST/$APP_NAME.app"

echo "✓ Done: $DEST/$APP_NAME.app"
echo "  Open it with: open \"$DEST/$APP_NAME.app\""
