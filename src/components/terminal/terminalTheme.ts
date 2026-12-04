import type { ITheme, ITerminalOptions, Terminal as XTerm } from '@xterm/xterm';
import { currentTheme, onThemeChange, type ResolvedTheme } from '../../lib/theme';

export type TerminalThemeVariant = 'normal' | 'onboarding' | 'build' | 'logs' | 'connection';

type TerminalVisualOptions = Pick<
  ITerminalOptions,
  | 'fontFamily'
  | 'fontSize'
  | 'lineHeight'
  | 'cursorBlink'
  | 'cursorStyle'
  | 'scrollback'
  | 'minimumContrastRatio'
>;

/*
 * These values intentionally live at the xterm API boundary. They are not CSS
 * values and cannot be represented by the app token cascade; each terminal
 * variant consumes this one palette through createTerminalOptions().
 */
const DARK_TERMINAL_THEME: ITheme = {
  // Ship Lite dark: ChatGPT-style neutral greys, Apple system ANSI.
  background: '#181818',
  foreground: '#ececec',
  cursor: '#ececec',
  cursorAccent: '#181818',
  selectionBackground: 'rgba(255, 255, 255, 0.2)',
  black: '#000000',
  red: '#ff453a',
  green: '#30d158',
  yellow: '#ffd60a',
  blue: '#0a84ff',
  magenta: '#bf5af2',
  cyan: '#64d2ff',
  white: '#ececec',
  brightBlack: '#6e6e6e',
  brightRed: '#ff6961',
  brightGreen: '#4ae173',
  brightYellow: '#ffe066',
  brightBlue: '#64b5ff',
  brightMagenta: '#da8fff',
  brightCyan: '#8ce0ff',
  brightWhite: '#ffffff',
};

const LIGHT_TERMINAL_THEME: ITheme = {
  // Ship Lite light: warm paper, near-black ink, Apple light-mode ANSI.
  background: '#faf9f5',
  foreground: '#262624',
  cursor: '#141413',
  cursorAccent: '#faf9f5',
  selectionBackground: 'rgba(20, 20, 19, 0.14)',
  black: '#141413',
  red: '#d70015',
  green: '#248a3d',
  yellow: '#a05a00',
  blue: '#0040dd',
  magenta: '#8944ab',
  cyan: '#0071a4',
  white: '#87867f',
  brightBlack: '#5e5d58',
  brightRed: '#ff3b30',
  brightGreen: '#2e9e4a',
  brightYellow: '#c27400',
  brightBlue: '#007aff',
  brightMagenta: '#af52de',
  brightCyan: '#0a84ff',
  brightWhite: '#3d3d3a',
};

const TERMINAL_THEMES: Record<ResolvedTheme, ITheme> = {
  dark: DARK_TERMINAL_THEME,
  light: LIGHT_TERMINAL_THEME,
};

const STANDARD_TERMINAL_OPTIONS: TerminalVisualOptions = {
  fontFamily: 'ui-monospace, "SF Mono", "JetBrainsMono NF", Menlo, monospace',
  lineHeight: 1.2,
  cursorBlink: true,
  cursorStyle: 'block',
  scrollback: 5000,
  // Match VS Code's default and keep dim ANSI text readable on dark cells.
  minimumContrastRatio: 4.5,
};

const TERMINAL_VARIANT_OPTIONS: Record<TerminalThemeVariant, TerminalVisualOptions> = {
  normal: { ...STANDARD_TERMINAL_OPTIONS, fontSize: 13 },
  onboarding: { ...STANDARD_TERMINAL_OPTIONS, fontSize: 13 },
  build: { ...STANDARD_TERMINAL_OPTIONS, fontSize: 12, cursorStyle: 'bar' },
  logs: { ...STANDARD_TERMINAL_OPTIONS, fontSize: 13, cursorBlink: false, scrollback: 10000 },
  connection: { ...STANDARD_TERMINAL_OPTIONS, fontSize: 13, scrollback: 1000 },
};

/** Per-variant tweaks, per theme (logs sit on the panel surface). */
const TERMINAL_VARIANT_THEME: Record<
  ResolvedTheme,
  Record<TerminalThemeVariant, Partial<ITheme>>
> = {
  dark: { normal: {}, onboarding: {}, build: {}, logs: { background: '#222222' }, connection: {} },
  light: { normal: {}, onboarding: {}, build: {}, logs: { background: '#f0eee6' }, connection: {} },
};

/** The xterm palette for a variant in the given (default: current) theme. */
export function terminalThemeFor(
  variant: TerminalThemeVariant,
  theme: ResolvedTheme = currentTheme()
): ITheme {
  return { ...TERMINAL_THEMES[theme], ...TERMINAL_VARIANT_THEME[theme][variant] };
}

/** Re-colour a live terminal whenever the app theme changes. Returns unbind. */
export function bindTerminalTheme(
  term: XTerm,
  variant: TerminalThemeVariant,
  override?: Partial<ITheme>
): () => void {
  return onThemeChange((theme) => {
    term.options.theme = { ...terminalThemeFor(variant, theme), ...override };
  });
}

/**
 * Build the shared xterm options for a terminal surface.
 *
 * Callers may provide lifecycle/input overrides, but visual options and the
 * palette stay explicit and centralized here.
 */
export function createTerminalOptions(
  variant: TerminalThemeVariant,
  overrides: Partial<ITerminalOptions> = {}
): ITerminalOptions {
  const { theme: themeOverride, ...behaviorOverrides } = overrides;

  return {
    ...TERMINAL_VARIANT_OPTIONS[variant],
    ...behaviorOverrides,
    theme: {
      ...terminalThemeFor(variant),
      ...themeOverride,
    },
  };
}
