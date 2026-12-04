#!/usr/bin/env bash
# Fast pre-ship check for Ship Lite. Quiet on success, specific on failure.
#
#   pnpm check:fast          # changed files only (vs HEAD + untracked)
#   pnpm check:fast --all    # full test suite
#
# Runs on Node 22 (Node 25+ ships its own `localStorage`, which shadows jsdom's
# and fails hundreds of tests for nothing). Test failures listed in
# scripts/known-test-failures.txt are pre-existing and ignored; only NEW ones
# are reported. Refresh that list with `pnpm check:fast --all --update-baseline`.
set -uo pipefail
cd "$(dirname "$0")/.."
export PATH="/opt/homebrew/opt/node@22/bin:$PATH"

ALL=0; UPDATE=0
for arg in "$@"; do
  case "$arg" in
    --all) ALL=1 ;;
    --update-baseline) UPDATE=1; ALL=1 ;;
  esac
done

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
FAIL=0
step() { printf '%-12s' "$1"; }

# Changed source files (tracked changes + untracked), for formatting/tests.
CHANGED=$( { git diff --name-only HEAD; git ls-files --others --exclude-standard; } 2>/dev/null \
  | grep -E '^src/.*\.(ts|tsx|css)$' | sort -u | while read -r f; do [ -f "$f" ] && echo "$f"; done )

step format
if [ -n "$CHANGED" ]; then
  echo "$CHANGED" | xargs npx prettier --write --log-level warn >/dev/null 2>"$TMP/fmt" \
    && echo ok || { echo FAIL; cat "$TMP/fmt"; FAIL=1; }
else echo "ok (nothing changed)"; fi

step tokens
pnpm -s tokens:inventory >/dev/null 2>&1 && echo ok || { echo FAIL; FAIL=1; }

step types
if npx tsc --noEmit >"$TMP/tsc" 2>&1; then echo ok
else echo FAIL; head -20 "$TMP/tsc"; FAIL=1; fi

step patterns
if pnpm -s check:patterns >"$TMP/pat" 2>&1; then echo ok
else echo FAIL; grep -E "✗|^[a-z-]+: src|undefined:" "$TMP/pat" | head -12; FAIL=1; fi

step emdash
if grep -n "—" src/components/dashboard/Changelog.tsx | grep -v "^\s*[0-9]*:\s*\(\*\|//\)" >"$TMP/dash"; then
  echo "FAIL (changelog has an em dash)"; cat "$TMP/dash"; FAIL=1
else echo ok; fi

step tests
if [ "$ALL" = 1 ]; then
  pnpm exec vitest run >"$TMP/vt" 2>&1
elif [ -n "$CHANGED" ]; then
  # shellcheck disable=SC2086
  pnpm exec vitest related --run $CHANGED >"$TMP/vt" 2>&1
else
  : >"$TMP/vt"
fi
sed 's/\x1b\[[0-9;]*m//g' "$TMP/vt" | grep -E "^ FAIL " | sed 's/^ FAIL  //' | sort -u >"$TMP/failed"
if [ "$UPDATE" = 1 ]; then
  cp "$TMP/failed" scripts/known-test-failures.txt
  echo "baseline updated ($(wc -l <"$TMP/failed" | tr -d ' ') known failures)"
else
  comm -23 "$TMP/failed" <(sort -u scripts/known-test-failures.txt) >"$TMP/new"
  SUMMARY=$(sed 's/\x1b\[[0-9;]*m//g' "$TMP/vt" | grep -E "^\s+Tests " | tail -1 | xargs)
  if [ -s "$TMP/new" ]; then
    echo "FAIL ($(wc -l <"$TMP/new" | tr -d ' ') new)"; head -20 "$TMP/new"; FAIL=1
  else
    echo "ok ${SUMMARY:+($SUMMARY, known failures ignored)}"
  fi
fi

# Not `git diff | grep -q`: with pipefail, grep -q exiting early makes git
# fail on SIGPIPE once the diff is long, and the Rust check silently skipped.
if [ "$ALL" = 1 ] || [ -n "$(git diff --name-only HEAD -- src-tauri)" ]; then
  step rust
  if (cd src-tauri && cargo check --quiet >"$TMP/cargo" 2>&1); then echo ok
  else echo FAIL; grep -E "^error" -A6 "$TMP/cargo" | head -20; FAIL=1; fi
fi

exit $FAIL
