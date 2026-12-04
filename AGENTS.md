# Agent instructions for Ship Lite

Read `CLAUDE.md` first. It covers how to run, check and ship the app, the rules the code follows, and where the detailed docs live.

The short version:

- Work in the dev build and check with `pnpm check:fast` before calling anything done.
- Every change that ships gets a changelog line and a version bump.
- Keep commits, comments and UI text short, plain and human. Never use em dashes. No AI credit lines in commits or pull requests.
- Ship Lite shares nothing with Ship Studio. Don't read or write `~/.ship-studio` or `.shipstudio/`.
