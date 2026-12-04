/**
 * The project kit: the rules, docs, skills and git setup every project starts
 * with (see `src-tauri/src/commands/project_kit`).
 *
 * New projects get it during creation. Existing projects get it only when the
 * person asks, through `kit.setup`.
 */

import { invoke } from '@tauri-apps/api/core';
import { getGitHubUsername } from './github';
import { logger } from './logger';
import { basename } from './paths';
import { startAgentWithPrompt } from './agentRequests';

/** What the person told us at setup. Anything left out reads "Needs verification." */
export interface KitAnswers {
  projectName?: string;
  person?: string;
  /** GitHub login or organisation the project belongs to. Empty for "No GitHub". */
  githubOwner?: string;
  client?: string;
  summary?: string;
  people?: string;
  figmaUrl?: string;
  asanaUrl?: string;
  sanityUrl?: string;
  vercelUrl?: string;
}

export type KitFileState = 'present' | 'missing' | 'differs';

export interface KitStatus {
  kitVersion: number | null;
  files: { path: string; state: KitFileState }[];
}

export interface GithubOwnerInfo {
  owner: string | null;
  signedIn: boolean;
}

/** The name this person uses on projects (handoffs, git author). */
export async function getProjectPersonName(): Promise<string> {
  try {
    return await invoke<string>('get_project_person_name');
  } catch {
    return '';
  }
}

export async function setProjectPersonName(name: string): Promise<void> {
  await invoke('set_project_person_name', { name });
}

export async function getProjectKitStatus(projectPath: string): Promise<KitStatus> {
  return invoke<KitStatus>('project_kit_status', { projectPath });
}

export async function installProjectKit(
  projectPath: string,
  answers: KitAnswers
): Promise<string[]> {
  return invoke<string[]>('install_project_kit', { projectPath, answers });
}

export async function getProjectGithubOwner(projectPath: string): Promise<GithubOwnerInfo> {
  return invoke<GithubOwnerInfo>('project_github_owner_info', { projectPath });
}

/** The answers a project gets when nobody filled in the setup step. */
export async function defaultKitAnswers(): Promise<KitAnswers> {
  const [person, githubOwner] = await Promise.all([
    getProjectPersonName(),
    getGitHubUsername().catch(() => ''),
  ]);
  return { person, githubOwner };
}

/**
 * Give a freshly created project the kit and its first commit.
 *
 * Best-effort: the project already exists and the person waited for it, so a
 * failure here is logged and never loses the project.
 */
export async function setUpNewProject(projectPath: string, answers: KitAnswers): Promise<void> {
  const defaults = await defaultKitAnswers();
  const filled: KitAnswers = {
    ...answers,
    person: answers.person?.trim() || defaults.person,
    githubOwner: answers.githubOwner ?? defaults.githubOwner,
  };
  try {
    await installProjectKit(projectPath, filled);
    await invoke('init_project_repo', { projectPath, person: filled.person ?? '' });
  } catch (err) {
    logger.warn('[ProjectKit] Could not set up the new project', { error: String(err) });
  }
}

/** The prompt an agent gets after the kit is added to an existing project. */
export function adoptKitPrompt(differs: string[]): string {
  const files = differs.length > 0 ? differs.map((f) => `- ${f}`).join('\n') : '- none';
  return [
    'This project just got the project kit: AGENTS.md (the team rules), docs/, and skills in .claude/skills.',
    'Read AGENTS.md and docs/README.md, then compare them with what this project already had.',
    'These files already existed and were left as they were:',
    files,
    'Also look for older notes that overlap with the kit, like handoff or "where we left off" files, other instruction files, and rules in CLAUDE.md that disagree with AGENTS.md.',
    'Tell me in plain words what overlaps or conflicts and what you suggest. Ask before moving, merging or deleting anything. Fill docs/PROJECT.md and docs/CURRENT-STATE.md from what you find, marking anything uncertain as Needs verification.',
  ].join('\n\n');
}

export interface ProjectBrief {
  hasDocs: boolean;
  /** What was entered at setup, read back from docs/PROJECT.md and docs/README.md. */
  setup: {
    started: string | null;
    client: string | null;
    summary: string | null;
    people: string | null;
    githubOwner: string | null;
    links: [string, string][];
  };
  currentState: string | null;
  decisions: { title: string; status: string | null }[];
  handoffs: { person: string; summary: string; updated: string | null }[];
}

/** What the Brief popup shows, read from the project's committed docs. */
export async function readProjectBrief(projectPath: string): Promise<ProjectBrief> {
  return invoke<ProjectBrief>('read_project_brief', { projectPath });
}

/**
 * The first message for a new project's agent, built from what the person
 * wrote in "What we're building", so they don't have to type it twice.
 */
export function kickoffPrompt(answers: KitAnswers): string | null {
  const summary = answers.summary?.trim();
  if (!summary) return null;
  return `${summary}\n\n(This is a new project. Read AGENTS.md and docs/PROJECT.md first, then let's get started.)`;
}

/** Opening prompts for the kit's skills. */
export const KIT_PROMPTS = {
  brief: 'Use the project-brief skill: where does this project stand right now?',
  checkpoint: 'Use the checkpoint skill to save where my work stands.',
  handoff: 'Use the handoff skill. I want to hand this work to a teammate.',
  mergeToMain: (branch: string) =>
    `Use the merge-to-main skill to merge ${branch} into main. I'm the one merging, so check with me on any real conflicts.`,
  processMeeting: (file: string) =>
    `Use the process-meeting skill on ${file}. Walk me through the decisions before anything goes into docs/DECISIONS.md.`,
};

/**
 * Add the kit's missing files, then hand the review to an agent. On a project
 * that already has the kit, this only updates the kit's own files.
 */
export async function setUpProjectKit(projectPath: string): Promise<number> {
  const [defaults, owner, before] = await Promise.all([
    defaultKitAnswers(),
    getProjectGithubOwner(projectPath).catch(() => null),
    getProjectKitStatus(projectPath),
  ]);
  const differs = before.files.filter((f) => f.state === 'differs').map((f) => f.path);
  const written = await installProjectKit(projectPath, {
    ...defaults,
    projectName: basename(projectPath),
    githubOwner: owner?.owner ?? defaults.githubOwner,
  });
  // A project that already had the kit just got its kit files brought up to
  // date; there is nothing new for an agent to review.
  if (before.kitVersion !== null) return written.length;
  const person = (defaults.person || 'me').toLowerCase();
  startAgentWithPrompt(
    `${adoptKitPrompt(differs)}\n\nWhen we're done, commit the kit on a branch named ${person}/project-kit and open a pull request into main.`
  );
  return written.length;
}
