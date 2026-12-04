import { describe, expect, it } from 'vitest';
import { arrowKeys, caretMoveForClick, type BufferLike } from './terminalClickToCursor';

const RULE = '─'.repeat(40);

/** A fake buffer: `caret` marks the inverse cell the agent draws. */
function buffer(
  rows: string[],
  caret: { row: number; col: number } | null,
  cursor = { x: 0, y: 0 }
): BufferLike {
  return {
    length: rows.length,
    cursorX: cursor.x,
    cursorY: cursor.y,
    baseY: 0,
    getLine: (y) =>
      y < 0 || y >= rows.length
        ? undefined
        : {
            translateToString: (trimRight) => (trimRight ? rows[y].trimEnd() : rows[y]),
            getCell: (x) => ({
              isInverse: () => (caret && caret.row === y && caret.col === x ? 1 : 0),
            }),
          },
  };
}

const BOX = [
  'earlier output',
  RULE,
  '❯ hello world this wraps',
  '  onto a second line   ',
  RULE,
  '  ⏵⏵ auto mode on',
];

describe('caretMoveForClick', () => {
  it('moves left within the same row', () => {
    // Caret after "hello world" (col 13), click on the "w" of "world" (col 8).
    expect(caretMoveForClick(buffer(BOX, { row: 2, col: 13 }), { row: 2, col: 8 })).toBe(-5);
  });

  it('moves right across a wrapped row, counting the break as one character', () => {
    // Caret at the start of the text; click before "second" on the next row.
    // "hello world this wraps" is 22 chars + 1 for the break + "onto a " (7).
    expect(caretMoveForClick(buffer(BOX, { row: 2, col: 2 }), { row: 3, col: 9 })).toBe(30);
  });

  it('clamps a click past the end of a row to the end of its text', () => {
    expect(caretMoveForClick(buffer(BOX, { row: 2, col: 2 }), { row: 2, col: 38 })).toBe(22);
  });

  it('clamps a click in the indent to the start of the row', () => {
    expect(caretMoveForClick(buffer(BOX, { row: 3, col: 4 }), { row: 3, col: 0 })).toBe(-2);
  });

  it('ignores clicks outside the input box', () => {
    const b = buffer(BOX, { row: 2, col: 2 });
    expect(caretMoveForClick(b, { row: 0, col: 3 })).toBeNull();
    expect(caretMoveForClick(b, { row: 1, col: 3 })).toBeNull();
    expect(caretMoveForClick(b, { row: 5, col: 3 })).toBeNull();
  });

  it('falls back to the real cursor when no inverse caret is drawn', () => {
    expect(caretMoveForClick(buffer(BOX, null, { x: 7, y: 2 }), { row: 2, col: 2 })).toBe(-5);
  });

  it('does nothing when the caret cannot be found', () => {
    expect(caretMoveForClick(buffer(BOX, null, { x: 0, y: 5 }), { row: 2, col: 2 })).toBeNull();
  });

  it('does nothing between rules that are not a prompt', () => {
    const rows = [RULE, 'just some text', RULE];
    expect(caretMoveForClick(buffer(rows, { row: 1, col: 2 }), { row: 1, col: 5 })).toBeNull();
  });
});

describe('arrowKeys', () => {
  it('sends normal or application-mode arrows', () => {
    expect(arrowKeys(-2, false)).toBe('\x1b[D\x1b[D');
    expect(arrowKeys(1, true)).toBe('\x1bOC');
  });
});
