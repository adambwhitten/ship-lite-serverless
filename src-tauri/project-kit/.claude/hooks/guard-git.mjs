#!/usr/bin/env node
// Asks before the few commands that are hard to take back: force pushes, pushes to
// main and writes to Sanity. It never blocks. It hands the decision to the person,
// with the consequences spelled out.
import { execFileSync } from 'node:child_process';

function git(args, cwd) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

function ask(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
        permissionDecisionReason: reason,
      },
    }),
  );
  process.exit(0);
}

export function pushTarget(command, currentBranch) {
  const words = command.split(/\s+/).filter(Boolean);
  const positional = words.slice(words.indexOf('push') + 1).filter((w) => !w.startsWith('-'));
  const refspec = positional[1];
  if (!refspec) return currentBranch;
  const dest = refspec.includes(':') ? refspec.split(':')[1] : refspec;
  return dest.replace(/^\+/, '').replace(/^refs\/heads\//, '') || currentBranch;
}

export function classify(input, currentBranch) {
  // Sanity tool calls are not checked here: a batch of edits would ask once per
  // document. AGENTS.md has the agent ask once, in chat, before writing.
  if ((input.tool_name ?? 'Bash') !== 'Bash') return null;
  const command = String(input.tool_input?.command ?? '');
  for (const part of command.split(/&&|\|\||;|\|/)) {
    const segment = part.trim();
    if (/\bgit\b.*\bpush\b/.test(segment)) {
      const force = /\s(--force|--force-with-lease|--force-if-includes)(=\S+)?(\s|$)|\s-[a-zA-Z]*f[a-zA-Z]*(\s|$)|\s\+\S/.test(
        ` ${segment} `,
      );
      const target = pushTarget(segment, currentBranch);
      if (force) return { kind: 'force', branch: target };
      if (target === 'main') return { kind: 'main' };
    }
    // Only the Sanity CLI's write commands, typed the way you'd run them. A line
    // that merely mentions sanity (a read-only query, a script path) is fine.
    if (
      /\bsanity\s+((schema\s+)?deploy|(dataset\s+)?import|documents?\s+(create|delete|patch))\b/.test(
        segment
      ) ||
      (/\bsanity\s+migration\s+run\b/.test(segment) && /--no-dry-run/.test(segment))
    ) {
      return { kind: 'sanity' };
    }
  }
  return null;
}

function reasonFor(found, cwd) {
  if (found.kind === 'sanity') {
    return 'This writes to Sanity, which is the live content. Do you want to deploy this to Sanity?';
  }
  if (found.kind === 'main') {
    return 'This pushes straight to main. Our rule is to go through a pull request so whoever merges can check for conflicts first. Push to main anyway?';
  }
  const lost = git(['log', `HEAD..origin/${found.branch}`, '--format=%h %an: %s'], cwd);
  const loud = found.branch === 'main' ? ' Everyone builds on main, so this affects the whole team.' : '';
  const detail = lost
    ? `These commits on GitHub would be gone (as of the last fetch):\n${lost}`
    : "Nothing of anyone else's would be lost, as of the last fetch.";
  return `Our rule is to never force push without checking. This replaces ${found.branch} on GitHub with your copy.${loud}\n${detail}\nStill want to do it?`;
}

async function main() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  const input = JSON.parse(raw || '{}');
  const cwd = input.cwd || process.cwd();
  const found = classify(input, git(['rev-parse', '--abbrev-ref', 'HEAD'], cwd));
  if (found) ask(reasonFor(found, cwd));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(() => process.exit(0));
}
