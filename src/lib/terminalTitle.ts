/**
 * Remove agent activity glyphs from a terminal title before it is shown in
 * Ship Lite's tab and sidebar labels.
 *
 * Claude Code animates its thinking state by repeatedly replacing a leading
 * Braille character in the terminal title. Match the complete Braille Unicode
 * block rather than individual frames so newly introduced or multi-character
 * frames cannot leak into the visible title beside Ship Lite's own loader.
 */
const AGENT_STATUS_PREFIX = /^[\u2800-\u28ff\u25d0-\u25d3\u25f4-\u25f7·•✳✱✲*]+\s*/u;

/** Frames Claude Code shows while it works: Braille dots, or (newer) half circles. */
const WORKING_FRAME = /^[\u2800-\u28ff\u25d0-\u25d3\u25f4-\u25f7·•]/u;
/** The star it shows when it's done and waiting for you. */
const WAITING_FRAME = /^[✳✱✲*]/u;

/** What the agent is doing, from the glyph at the start of its terminal title. */
export function titleActivity(title: string): 'thinking' | 'waiting' | 'idle' {
  if (WORKING_FRAME.test(title)) return 'thinking';
  if (WAITING_FRAME.test(title)) return 'waiting';
  return 'idle';
}

export function sanitizeTerminalTitle(title: string): string {
  return title.replace(AGENT_STATUS_PREFIX, '').trim();
}
