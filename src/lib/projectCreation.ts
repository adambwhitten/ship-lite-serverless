/**
 * Scaffolding a new project from a template, shared by the New Project
 * wizard (`hooks/useProjectCreation`) and the home composer.
 *
 * Steps: clone (bundled starter copy, `git clone` through a PTY, or an empty
 * folder for blank) → init (`remove_git_history`, gitignore `.shiplite/`)
 * → install (`npm install` through a PTY, unless the template skips it) →
 * project kit and first commit → done. Resolves with the new project's path.
 *
 * Gotcha: `waitForPtyExit` treats a `null` exit code (process killed) as
 * success, so a killed install proceeds; the clone step treats `null` as an
 * interruption instead (issue #342).
 */

import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { checkNpmCachePermissions } from './setup';
import { setUpNewProject, type KitAnswers } from './projectKit';
import { getWindowLabel } from './window';

/** Creation progress steps */
export type CreationStep = 'clone' | 'init' | 'install' | 'done';

/** The parts of a template that scaffolding needs. */
export interface ScaffoldTemplate {
  id: string;
  /** Bundled starter folder under `templates/`, copied with no network. */
  local?: string;
  repo: string;
  skipInstall?: boolean;
}

/** A name the user has to change; show `message` as-is. */
export class ProjectNameError extends Error {}

/** Extra PTY exit-code mappings specific to the creation flow (template scaffolds). */
export const CREATE_FLOW_EXIT_MESSAGES: Record<number, string> = {
  69: 'Xcode Command Line Tools license has not been accepted. Open Terminal and run:\nsudo xcodebuild -license accept\n\nThen try creating the project again.',
  // Git exits 128 for many fatal reasons. The shared table maps it to "Git
  // authentication failed. Make sure you're signed into GitHub." — true for
  // the import flow's private-repo clones, but wrong here: every template is
  // a public repo cloned anonymously, so no GitHub sign-in is involved and
  // that advice sent a reporter chasing re-auth instead of the real (NAS)
  // problem (issue #841). describeProcessError recognizes the specific
  // filesystem/ownership causes before this; this is the honest fallback for
  // everything it couldn't name.
  128: "The template couldn't be downloaded — git stopped with a fatal error. Check that your projects folder is on a connected, writable drive and that this computer can reach github.com, then try again.",
};

/** Folder-safe project name: lowercase letters, digits and single dashes. */
export function projectSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

async function existingProjectNames(): Promise<Set<string>> {
  try {
    const projects = await invoke<{ name: string; path: string }[]>('list_projects');
    return new Set(projects.map((p) => p.name.toLowerCase()));
  } catch {
    // If we can't check, proceed anyway
    return new Set();
  }
}

/** Validate a typed name: its slug, or a ProjectNameError to show. */
export async function checkProjectName(name: string): Promise<string> {
  if (!name.trim()) throw new ProjectNameError('Please enter a project name');
  const slug = projectSlug(name);
  if (!slug) throw new ProjectNameError('Invalid project name');
  if ((await existingProjectNames()).has(slug)) {
    throw new ProjectNameError(`A project named "${slug}" already exists`);
  }
  return slug;
}

/** `base`, or `base-2`, `base-3`... whichever isn't taken yet. */
export async function availableProjectSlug(base: string): Promise<string> {
  const slug = projectSlug(base) || 'new-project';
  const taken = await existingProjectNames();
  if (!taken.has(slug)) return slug;
  let n = 2;
  while (taken.has(`${slug}-${n}`)) n++;
  return `${slug}-${n}`;
}

/** Resolve with a PTY's exit code (null = killed); reject with its output on failure. */
export function waitForPtyExit(targetId: number): Promise<number | null> {
  return new Promise((resolve, reject) => {
    let unlistenExit: UnlistenFn | null = null;
    let unlistenOutput: UnlistenFn | null = null;
    const outputLines: string[] = [];
    const MAX_OUTPUT_LINES = 30;

    // Capture process output so we can surface it on failure
    void listen<{ id: number; data: string }>('pty-output', (event) => {
      if (event.payload.id === targetId) {
        const lines = event.payload.data.split(/\r?\n/).filter((l) => l.trim());
        for (const line of lines) {
          outputLines.push(line);
          if (outputLines.length > MAX_OUTPUT_LINES) outputLines.shift();
        }
      }
    }).then((fn) => {
      unlistenOutput = fn;
    });

    void listen<{ id: number; code: number | null }>('pty-exit', (event) => {
      if (event.payload.id === targetId) {
        unlistenExit?.();
        unlistenOutput?.();
        if (event.payload.code === 0 || event.payload.code === null) {
          resolve(event.payload.code);
        } else {
          const output = outputLines.join('\n').trim();
          const msg = output
            ? `Process exited with code ${event.payload.code}\n\n${output}`
            : `Process exited with code ${event.payload.code}`;
          reject(new Error(msg));
        }
      }
    }).then((fn) => {
      unlistenExit = fn;
    });
  });
}

/** Run npm install via PTY, with a pre-check for permissions */
export async function runNpmInstall(projectPath: string): Promise<void> {
  // Pre-check: verify npm cache is writable
  const cacheStatus = await checkNpmCachePermissions();
  if (cacheStatus === 'not_writable') {
    throw new Error(
      "npm can't write to its cache directory (~/.npm). This usually happens when npm was previously run with sudo.\n\nTo fix, open a terminal and run:\nsudo chown -R $(whoami) ~/.npm"
    );
  }

  const installId = await invoke<number>('spawn_pty', {
    options: {
      cwd: projectPath,
      command: 'npm',
      args: ['install'],
      rows: 10,
      cols: 80,
    },
    windowLabel: getWindowLabel(),
  });

  await waitForPtyExit(installId);
}

/**
 * Create `slug` (already checked) in the projects folder from `template`.
 * `onStep` hears each step with the project's path as soon as it's known.
 */
export async function scaffoldProject(
  template: ScaffoldTemplate,
  slug: string,
  onStep: (step: CreationStep, projectPath: string) => void = () => {},
  kit: KitAnswers = {}
): Promise<string> {
  // Ensure ShipStudio directory exists
  const shipstudioDir = await invoke<string>('ensure_shipstudio_dir');
  const projectPath = `${shipstudioDir}/${slug}`;
  onStep('clone', projectPath);

  if (template.id === 'blank') {
    // Blank project: just create the directory
    await invoke('create_blank_project', { projectPath });
    await setUpNewProject(projectPath, { projectName: slug, ...kit });
    onStep('done', projectPath);
    return projectPath;
  }

  if (template.local) {
    // Bundled starter: copy it locally — no network, no GitHub.
    await invoke('copy_local_template', { template: template.local, projectPath });
  } else {
    // Clone template
    const cloneId = await invoke<number>('spawn_pty', {
      options: {
        cwd: shipstudioDir,
        command: 'git',
        args: ['clone', template.repo, slug],
        rows: 10,
        cols: 80,
      },
      windowLabel: getWindowLabel(),
    });

    // A null exit code means the clone PTY was killed (window closed, app
    // reload) — possibly before git even created the target folder.
    // Proceeding would run remove_git_history against a path that doesn't
    // exist (issue #342). Unlike the install step below, a killed clone can
    // never be treated as success.
    if ((await waitForPtyExit(cloneId)) === null) {
      throw new Error(
        'Project creation was interrupted before the template finished downloading. Please try again.'
      );
    }
  }

  // Remove .git folder so project starts fresh (not connected to template repo)
  onStep('init', projectPath);
  await invoke('remove_git_history', { projectPath });

  // Ensure .shiplite/ is gitignored to prevent phantom changes
  await invoke('ensure_gitignore_has_shipstudio', { projectPath });

  // Install dependencies (skip for templates with no package.json)
  if (!template.skipInstall) {
    onStep('install', projectPath);
    await runNpmInstall(projectPath);
  }
  // The rules, docs and skills every project starts with, then git, so the
  // first commit holds the project as it began.
  await setUpNewProject(projectPath, { projectName: slug, ...kit });
  onStep('done', projectPath);
  return projectPath;
}
