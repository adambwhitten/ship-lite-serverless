import { describe, expect, it } from 'vitest';
import { claudeLoginHealth, claudeLoginSummary, type ClaudeLogin } from './accounts';

const NOW = 1_800_000_000;
const login = (over: Partial<ClaudeLogin>): ClaudeLogin => ({
  accountId: 'acme',
  source: 'token',
  email: null,
  expiresAt: NOW + 300 * 86400,
  ...over,
});

describe('Claude login health', () => {
  it('is ok for a token with months left', () => {
    expect(claudeLoginHealth(login({}), NOW)).toBe('ok');
  });

  it('warns when a token is within 30 days of expiry', () => {
    expect(claudeLoginHealth(login({ expiresAt: NOW + 10 * 86400 }), NOW)).toBe('warn');
  });

  it('warns for an interactive login that can sign out', () => {
    expect(claudeLoginHealth(login({ source: 'native', expiresAt: null }), NOW)).toBe('warn');
    expect(claudeLoginSummary(login({ source: 'native' }))).toMatch(/may sign out/);
  });

  it('is off when not connected', () => {
    expect(claudeLoginHealth(login({ source: 'none' }), NOW)).toBe('off');
    expect(claudeLoginHealth(undefined, NOW)).toBe('off');
    expect(claudeLoginSummary(undefined)).toBe('Claude not connected');
  });
});
