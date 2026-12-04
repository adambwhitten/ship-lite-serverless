/**
 * Click-to-place-the-cursor for agent prompts (Claude Code style).
 *
 * The agent owns its input box, so the only way to move its caret is to send
 * arrow keys. We find the box (the rows between the two horizontal rules
 * around the caret), turn both the caret and the clicked cell into character
 * offsets in the typed text, and send that many Left/Right presses. Never
 * Up/Down: at the box's edges those walk prompt history instead.
 *
 * Offsets assume each row break is one character (a typed newline, or the
 * space the agent dropped when it wrapped). That holds for normal prose;
 * mid-word breaks or wide glyphs can leave the caret a character off.
 */

/** The bits of an xterm cell this module reads. */
export interface CellLike {
  isInverse(): number;
}

/** The bits of an xterm buffer line this module reads. */
export interface LineLike {
  translateToString(trimRight?: boolean): string;
  getCell(x: number): CellLike | undefined;
}

/** The bits of an xterm buffer this module reads. */
export interface BufferLike {
  length: number;
  cursorX: number;
  cursorY: number;
  baseY: number;
  getLine(y: number): LineLike | undefined;
}

export interface CellPos {
  /** Absolute buffer row. */
  row: number;
  col: number;
}

/** How far up/down from the click to look for the box's rules. */
const MAX_SCAN_ROWS = 60;
const PROMPT_SYMBOLS = ['❯', '>'];

function isRule(text: string): boolean {
  const t = text.trim();
  return t.length >= 8 && /^─+$/.test(t);
}

interface PromptBox {
  /** First and last absolute rows of the typed text. */
  top: number;
  bottom: number;
  /** Column where typed text starts on every row. */
  indent: number;
}

function findBox(buffer: BufferLike, aroundRow: number): PromptBox | null {
  const text = (y: number) => buffer.getLine(y)?.translateToString(true) ?? '';
  let top = -1;
  for (let y = aroundRow; y >= Math.max(0, aroundRow - MAX_SCAN_ROWS); y--) {
    if (isRule(text(y))) {
      top = y + 1;
      break;
    }
  }
  let bottom = -1;
  for (let y = aroundRow; y < Math.min(buffer.length, aroundRow + MAX_SCAN_ROWS); y++) {
    if (isRule(text(y))) {
      bottom = y - 1;
      break;
    }
  }
  if (top < 0 || bottom < top) return null;
  const first = text(top);
  const symbolAt = first.search(/\S/);
  if (symbolAt < 0 || !PROMPT_SYMBOLS.includes(first[symbolAt])) return null;
  // Text starts one space after the prompt symbol.
  return { top, bottom, indent: symbolAt + 2 };
}

/** The caret is drawn as an inverse cell; fall back to the real cursor. */
function findCaret(buffer: BufferLike, box: PromptBox): CellPos | null {
  for (let y = box.top; y <= box.bottom; y++) {
    const line = buffer.getLine(y);
    if (!line) continue;
    const width = line.translateToString(false).length;
    for (let x = box.indent; x < width; x++) {
      if (line.getCell(x)?.isInverse()) return { row: y, col: x };
    }
  }
  const row = buffer.baseY + buffer.cursorY;
  if (row >= box.top && row <= box.bottom) return { row, col: buffer.cursorX };
  return null;
}

function offsetOf(buffer: BufferLike, box: PromptBox, pos: CellPos): number {
  const len = (y: number) =>
    Math.max(0, (buffer.getLine(y)?.translateToString(true) ?? '').length - box.indent);
  let offset = 0;
  for (let y = box.top; y < pos.row; y++) offset += len(y) + 1;
  return offset + Math.min(Math.max(pos.col - box.indent, 0), len(pos.row));
}

/**
 * Arrow presses that move the agent's caret to the clicked cell: negative is
 * Left, positive is Right. `null` when the click isn't inside the input box
 * (or there's no box), so the click should do nothing extra.
 */
export function caretMoveForClick(buffer: BufferLike, target: CellPos): number | null {
  // Look for the box around the click: the agent may park the real cursor
  // outside it. A click on a rule or outside any box finds nothing.
  const box = findBox(buffer, target.row);
  if (!box) return null;
  const caret = findCaret(buffer, box);
  if (!caret) return null;
  return offsetOf(buffer, box, target) - offsetOf(buffer, box, caret);
}

/** Escape sequence for `delta` Left/Right presses. */
export function arrowKeys(delta: number, applicationCursorKeys: boolean): string {
  const prefix = applicationCursorKeys ? '\x1bO' : '\x1b[';
  return (prefix + (delta < 0 ? 'D' : 'C')).repeat(Math.min(Math.abs(delta), 4000));
}
