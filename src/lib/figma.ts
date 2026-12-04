/**
 * Figma through Ship Lite's own plugin ("Ship Lite Bridge"), which runs in
 * the Figma desktop app as whoever has the file open. See
 * `src-tauri/src/commands/figma`.
 */

import { invoke } from '@tauri-apps/api/core';

export interface FigmaConnectedFile {
  session: string;
  file: string;
  page: string;
  user: string;
  editor: string;
}

export interface FigmaStatus {
  /** The plugin manifest to import into Figma, once written. */
  manifestPath: string | null;
  files: FigmaConnectedFile[];
}

export function getFigmaStatus(): Promise<FigmaStatus> {
  return invoke<FigmaStatus>('figma_status');
}

/** Show the plugin's manifest in Finder, for Figma's "Import plugin from manifest". */
export function revealFigmaPlugin(): Promise<void> {
  return invoke('reveal_figma_plugin');
}
