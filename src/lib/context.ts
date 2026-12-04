/**
 * Context — a project's private outside context (meetings, pasted emails and
 * notes, screenshots, documents, links) kept in `.shiplite/context/`
 * (git-ignored). Typed wrappers over the Rust `context` commands.
 *
 * @module lib/context
 */

import { convertFileSrc, invoke } from '@tauri-apps/api/core';

export const CONTEXT_DIR = '.shiplite/context';
export const BRIEF_FILE = 'PROJECT-BRIEF.md';

export type ContextKind = 'meeting' | 'note' | 'link' | 'image' | 'file';

/** One item saved in the project. */
export interface ContextItem {
  file: string;
  kind: ContextKind;
  title: string;
  date: string;
  duration: string | null;
  participants: string[];
  wisprId: string | null;
  /** Image/PDF path relative to the context folder (`files/…`). */
  attachment: string | null;
  /** Images/PDFs only. */
  summaryState: 'pending' | 'done' | 'failed' | null;
  gist: string | null;
}

/** A meeting in Wispr Flow, as listed in the picker. */
export interface WisprMeeting {
  id: string;
  title: string;
  createdAt: string;
  durationMs: number | null;
  participants: string[];
  hasTranscript: boolean;
  summaryPreview: string | null;
}

export interface WisprMeetingList {
  meetings: WisprMeeting[];
  suggested: string[];
  imported: string[];
}

export function listProjectContext(projectPath: string): Promise<ContextItem[]> {
  return invoke<ContextItem[]>('list_project_context', { projectPath });
}

export function listWisprMeetings(
  projectPath: string,
  search?: string,
  limit?: number
): Promise<WisprMeetingList> {
  return invoke<WisprMeetingList>('wispr_list_meetings', {
    projectPath,
    search: search ?? null,
    limit: limit ?? null,
  });
}

export function importWisprMeetings(
  projectPath: string,
  meetingIds: string[]
): Promise<ContextItem[]> {
  return invoke<ContextItem[]>('import_wispr_meetings', { projectPath, meetingIds });
}

/** Pasted text (email, Slack thread, notes) — or a bare URL, saved as a link. */
export function addContextNote(
  projectPath: string,
  text: string,
  title?: string
): Promise<ContextItem> {
  return invoke<ContextItem>('add_context_note', { projectPath, text, title: title ?? null });
}

/** A dropped/pasted file, sent as base64 with its name. */
export function addContextFile(
  projectPath: string,
  name: string,
  base64: string
): Promise<ContextItem> {
  return invoke<ContextItem>('add_context_file', { projectPath, name, base64, path: null });
}

/** A file picked from disk. */
export function addContextFileFromPath(projectPath: string, path: string): Promise<ContextItem> {
  return invoke<ContextItem>('add_context_file', { projectPath, path, name: null, base64: null });
}

/** Write a summary for an image/PDF with the project's own agent (its workspace plan). */
export function summarizeContextItem(projectPath: string, file: string): Promise<ContextItem> {
  return invoke<ContextItem>('summarize_context_item', { projectPath, file });
}

export function deleteProjectContext(projectPath: string, file: string): Promise<void> {
  return invoke<void>('delete_project_context', { projectPath, file });
}

export function readContextItem(projectPath: string, file: string): Promise<string> {
  return invoke<string>('read_context_item', { projectPath, file });
}

/** Files the panel accepts by drop, paste or picker. */
export const ACCEPTED_FILES = /\.(md|markdown|txt|eml|vtt|srt|png|jpe?g|gif|webp|heic|pdf)$/i;

/** A browser File → base64 (no data: prefix). */
export function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      resolve(result.slice(result.indexOf(',') + 1));
    };
    reader.onerror = () => reject(reader.error ?? new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

/** A webview URL for an item's image, or null when it can't be shown. */
export function contextFileUrl(contextPath: string, attachment: string): string | null {
  try {
    return convertFileSrc(`${contextPath}/${attachment}`);
  } catch {
    return null;
  }
}

/** The prompt pasted into the agent by "Catch up". */
export function catchUpPrompt(files: string[]): string {
  const list = files.map((f) => `\`${CONTEXT_DIR}/${f}\``).join(', ');
  const which = files.length === 1 ? 'this context item' : `these ${files.length} context items`;
  return (
    `Catch up on ${which}: ${list}. Read ${files.length === 1 ? 'it' : 'them'} (open any ` +
    `screenshot or PDF in \`${CONTEXT_DIR}/files/\` when exact details matter, and read ` +
    `\`${CONTEXT_DIR}/INDEX.md\` for the rest). Tell me what was decided or asked for, what ` +
    `changes for this project, open questions, and action items (owner — task). Then update ` +
    `\`${CONTEXT_DIR}/${BRIEF_FILE}\` with dated entries ending in "(from: <file>)". ` +
    `Keep everything inside ${CONTEXT_DIR}/ — never commit it.`
  );
}

/** "2026-10-09 15:04:05.123 +00:00" → Date (Wispr's createdAt). */
export function wisprDate(createdAt: string): Date {
  return new Date(createdAt.replace(' ', 'T').replace(' +00:00', 'Z'));
}
