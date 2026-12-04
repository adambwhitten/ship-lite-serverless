import { describe, expect, it } from 'vitest';
import { sanitizeTerminalTitle, titleActivity } from './terminalTitle';

describe('sanitizeTerminalTitle', () => {
  it.each(['⠂', '⠐', '⠋', '⣿'])('removes Braille spinner frame %s', (frame) => {
    expect(sanitizeTerminalTitle(`${frame} ship-studio`)).toBe('ship-studio');
  });

  it('removes a multi-character animated status prefix', () => {
    expect(sanitizeTerminalTitle('⠂⠐⠋ ship-studio')).toBe('ship-studio');
  });

  it('continues to remove the existing dot and star status markers', () => {
    expect(sanitizeTerminalTitle('· ship-studio')).toBe('ship-studio');
    expect(sanitizeTerminalTitle('✳ ship-studio')).toBe('ship-studio');
  });

  it('preserves an ordinary terminal title', () => {
    expect(sanitizeTerminalTitle('ship-studio')).toBe('ship-studio');
  });
});

describe('newer Claude Code titles', () => {
  it.each(['◐', '◓', '◑', '◒'])('strips the half-circle frame %s', (frame) => {
    expect(sanitizeTerminalTitle(`${frame} ship-lite-agents-design`)).toBe(
      'ship-lite-agents-design'
    );
  });
});

describe('titleActivity', () => {
  it.each(['◐', '◓', '◑', '◒', '⠂', '⠐', '⠋', '·'])('reads %s as working', (frame) => {
    expect(titleActivity(`${frame} fix footer`)).toBe('thinking');
  });

  it('reads the star as done and waiting for you', () => {
    expect(titleActivity('✳ fix footer')).toBe('waiting');
  });

  it('reads a plain title as idle', () => {
    expect(titleActivity('Claude Code')).toBe('idle');
  });
});
