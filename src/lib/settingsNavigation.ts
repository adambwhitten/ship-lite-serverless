/**
 * Settings navigation: lets a caller (a palette command, a link elsewhere)
 * open Settings on a particular section. The request is taken once, when the
 * Settings window opens; with none pending it opens on General.
 *
 * @module lib/settingsNavigation
 */

let pending: string | null = null;

/** Ask the next Settings open to land on this section (e.g. `'about'`). */
export function requestSettingsSection(section: string): void {
  pending = section;
}

/** Consume the pending section request, if any. */
export function takeRequestedSettingsSection(): string | null {
  const section = pending;
  pending = null;
  return section;
}
