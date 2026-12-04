/**
 * Appearance: System / Dark / Light.
 *
 * The preference lives in localStorage (read synchronously before first paint,
 * so there is no flash of the wrong theme) and resolves to `data-theme` on
 * <html>. Every colour in the app follows from the core tokens, which the
 * light block in tokens-core.css overrides. The native window appearance
 * (traffic lights, vibrancy) is kept in step via Tauri's `setTheme`.
 *
 * @module lib/theme
 */

import { getCurrentWindow } from '@tauri-apps/api/window';

export type ThemePreference = 'system' | 'dark' | 'light';
export type ResolvedTheme = 'dark' | 'light';

const STORAGE_KEY = 'shiplite.theme';
export const THEME_CHANGED_EVENT = 'shiplite:theme-changed';

const darkQuery = (): MediaQueryList | null =>
  typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null;

export function getThemePreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'dark' || stored === 'light' || stored === 'system') return stored;
  } catch {
    // storage unavailable — fall through to the default
  }
  return 'dark';
}

export function resolveTheme(preference: ThemePreference = getThemePreference()): ResolvedTheme {
  if (preference !== 'system') return preference;
  return darkQuery()?.matches === false ? 'light' : 'dark';
}

export function currentTheme(): ResolvedTheme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

function apply(theme: ResolvedTheme) {
  const root = document.documentElement;
  if (root.dataset.theme === theme) return;
  root.dataset.theme = theme;
  window.dispatchEvent(new CustomEvent<ResolvedTheme>(THEME_CHANGED_EVENT, { detail: theme }));
}

/**
 * Point the native window at the preference, then apply the resolved theme.
 *
 * The web view's `prefers-color-scheme` reports the *window's* appearance, so
 * after forcing Dark/Light the window has to be released (`setTheme(null)`)
 * before "System" can read the Mac's real setting again.
 */
async function sync(preference: ThemePreference) {
  try {
    await getCurrentWindow().setTheme(preference === 'system' ? null : preference);
  } catch {
    // not running in Tauri (tests, harness) — CSS still applies
  }
  apply(resolveTheme(preference));
}

export function setThemePreference(preference: ThemePreference) {
  try {
    localStorage.setItem(STORAGE_KEY, preference);
  } catch {
    // ignore — the choice still applies for this session
  }
  void sync(preference);
}

/** Apply the saved theme and follow macOS when the preference is System. */
export function initTheme() {
  const preference = getThemePreference();
  // Best guess synchronously (no flash), then confirm once the window is synced.
  document.documentElement.dataset.theme = resolveTheme(preference);
  void sync(preference);
  darkQuery()?.addEventListener('change', () => {
    if (getThemePreference() === 'system') apply(resolveTheme('system'));
  });
}

/** Subscribe to resolved-theme changes. Returns an unsubscribe function. */
export function onThemeChange(listener: (theme: ResolvedTheme) => void): () => void {
  const handler = (event: Event) => listener((event as CustomEvent<ResolvedTheme>).detail);
  window.addEventListener(THEME_CHANGED_EVENT, handler);
  return () => window.removeEventListener(THEME_CHANGED_EVENT, handler);
}
