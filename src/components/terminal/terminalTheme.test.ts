import { describe, expect, it } from 'vitest';
import { createTerminalOptions, type TerminalThemeVariant } from './terminalTheme';

const variants: Array<
  [
    TerminalThemeVariant,
    {
      fontSize: number;
      cursorBlink: boolean;
      cursorStyle: 'block' | 'bar';
      scrollback: number;
      background: string;
    },
  ]
> = [
  [
    'normal',
    {
      fontSize: 13,
      cursorBlink: true,
      cursorStyle: 'block',
      scrollback: 5000,
      background: '#1e1e1e',
    },
  ],
  [
    'onboarding',
    {
      fontSize: 13,
      cursorBlink: true,
      cursorStyle: 'block',
      scrollback: 5000,
      background: '#1e1e1e',
    },
  ],
  [
    'build',
    {
      fontSize: 12,
      cursorBlink: true,
      cursorStyle: 'bar',
      scrollback: 5000,
      background: '#1e1e1e',
    },
  ],
  [
    'logs',
    {
      fontSize: 13,
      cursorBlink: false,
      cursorStyle: 'block',
      scrollback: 10000,
      background: '#252525',
    },
  ],
  [
    'connection',
    {
      fontSize: 13,
      cursorBlink: true,
      cursorStyle: 'block',
      scrollback: 1000,
      background: '#1e1e1e',
    },
  ],
];

describe('createTerminalOptions', () => {
  it.each(variants)('keeps the %s surface contract explicit', (variant, expected) => {
    expect(createTerminalOptions(variant)).toMatchObject({
      fontFamily: 'ui-monospace, "SF Mono", "JetBrainsMono NF", Menlo, monospace',
      fontSize: expected.fontSize,
      lineHeight: 1.2,
      cursorBlink: expected.cursorBlink,
      cursorStyle: expected.cursorStyle,
      scrollback: expected.scrollback,
      theme: {
        background: expected.background,
        foreground: '#dddddd',
        brightWhite: '#ffffff',
      },
    });
  });

  it('merges behavior and theme overrides without dropping the shared palette', () => {
    const options = createTerminalOptions('logs', {
      disableStdin: true,
      theme: { cursor: '#00ff00' },
    });

    expect(options.disableStdin).toBe(true);
    expect(options.theme).toMatchObject({
      cursor: '#00ff00',
      red: '#ff453a',
      brightBlue: '#64b5ff',
    });
  });
});
