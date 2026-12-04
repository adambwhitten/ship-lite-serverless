/**
 * useClaudeLoginWatch — about once a day, check every workspace's stored
 * Claude token (one 1-token request each) and warn before a login breaks:
 * a revoked token is dropped and reported, and a token within 30 days of
 * expiry gets a heads-up.
 *
 * @module hooks/useClaudeLoginWatch
 */

import { useEffect } from 'react';
import { listAccounts, listClaudeLogins, verifyClaudeLogins } from '../lib/accounts';
import { logger } from '../lib/logger';
import type { ToastType } from './useToasts';

const LAST_CHECK_KEY = 'shiplite.claudeLoginCheck';
const DAY_MS = 24 * 60 * 60 * 1000;
const EXPIRY_WARNING_SECONDS = 30 * 24 * 60 * 60;

function lastCheck(): number {
  try {
    return Number(localStorage.getItem(LAST_CHECK_KEY)) || 0;
  } catch {
    return 0;
  }
}

function markChecked() {
  try {
    localStorage.setItem(LAST_CHECK_KEY, String(Date.now()));
  } catch {
    // Storage unavailable — we'll just check again next launch.
  }
}

export function useClaudeLoginWatch(showToast: (message: string, type?: ToastType) => void) {
  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (Date.now() - lastCheck() < DAY_MS) return;
      markChecked();
      try {
        const [accounts, revoked] = await Promise.all([listAccounts(), verifyClaudeLogins()]);
        if (cancelled) return;
        const name = (id: string) => accounts.find((a) => a.id === id)?.name ?? 'A workspace';
        for (const id of revoked ?? []) {
          showToast(
            `${name(id)}: Claude login was revoked. Reconnect it from the workspace menu.`,
            'error'
          );
        }
        const now = Date.now() / 1000;
        for (const login of (await listClaudeLogins()) ?? []) {
          if (
            login.source === 'token' &&
            login.expiresAt &&
            login.expiresAt - now < EXPIRY_WARNING_SECONDS
          ) {
            const days = Math.max(0, Math.round((login.expiresAt - now) / 86400));
            showToast(
              `${name(login.accountId)}: Claude login expires in ${days} day${days === 1 ? '' : 's'}. Reconnect to renew it for a year.`,
              'info'
            );
          }
        }
      } catch (err) {
        logger.warn('[ClaudeLoginWatch] check failed', { error: String(err) });
      }
    };
    void run();
    const timer = window.setInterval(() => void run(), 60 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [showToast]);
}
