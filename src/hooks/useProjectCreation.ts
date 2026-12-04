/**
 * Hook that owns all project-creation logic for the CreateProject wizard —
 * state, side effects, and handlers — so the component only renders.
 *
 * Two-step form (`formStep`): pick a source ('select-template': a built-in
 * `TEMPLATES` entry, or a .zip via browser file picker / Tauri drag-drop) →
 * 'enter-name'. Then the creation pipeline (`currentStep`, mirrored by the
 * progress UI via `getStepStatus`): clone (`git clone` through a `spawn_pty`
 * PTY; zips go through `extract_template_zip`; blank uses
 * `create_blank_project`) → init (`remove_git_history` so the project
 * detaches from the template repo, gitignore `.shiplite/`) → install
 * (`npm install` via PTY, gated on an npm
 * cache-permission pre-check) → done → `onComplete(projectPath)`, which the
 * caller turns into a project open. `retryInstall` re-runs just the install
 * step against `createdProjectPath`.
 *
 * Consumed solely by `components/dashboard/CreateProject.tsx`.
 *
 * Boundaries: `spawn_pty` + the `pty-output`/`pty-exit` events (exit codes
 * mapped to friendly errors: 243 npm cache, 128 fatal git failure, 69 Xcode
 * license),
 * `list_projects` (duplicate-name check), `ensure_shipstudio_dir`,
 * lib/setup (`checkNpmCachePermissions`).
 *
 * Gotchas: `waitForPtyExit` (lib/projectCreation) treats a `null` exit code (process killed) as
 * SUCCESS, so a killed install proceeds to the next step; the clone step is
 * the exception and treats `null` as an interruption (issue #342). The two zip
 * sources are mutually exclusive (`zipFile` from the browser vs `zipPath`
 * from Tauri drag-drop — selecting one clears the other), and the native
 * drag-drop listeners are only attached on the select-template step while
 * not creating.
 *
 * @module hooks/useProjectCreation
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import {
  CREATE_FLOW_EXIT_MESSAGES,
  ProjectNameError,
  checkProjectName,
  runNpmInstall,
  scaffoldProject,
  type CreationStep,
} from '../lib/projectCreation';
import { trackError } from '../lib/analytics';
import { buildMigrationPrompt, initMigration } from '../lib/migration';
import { getDevServerPort } from '../lib/project';
import { queueHandoff } from '../lib/workflowHandoff';
import { friendlyProcessError } from '../lib/errors';
import { basename } from '../lib/paths';
import { logger } from '../lib/logger';
import {
  defaultKitAnswers,
  kickoffPrompt,
  setUpNewProject,
  type KitAnswers,
} from '../lib/projectKit';
import { getGitHubOrgs } from '../lib/github';

// ---------------------------------------------------------------------------
// Types & Constants
// ---------------------------------------------------------------------------

/** Grouping for the template picker, so the grid isn't an undifferentiated list. */
export type TemplateCategory = 'web' | 'mobile' | 'other';

/** Template definition for project scaffolding */
export interface Template {
  /** Unique identifier for the template */
  id: string;
  /** Display name */
  name: string;
  /** Short description of what the template includes */
  description: string;
  /** Starter bundled with the app (folder in `templates/`); copied locally, no GitHub. */
  local?: string;
  /** GitHub repository URL to clone */
  repo: string;
  /** Which section of the picker this template appears under */
  category: TemplateCategory;
  /** Skip the npm install step (templates with no package.json, e.g. HTML/Flutter) */
  skipInstall?: boolean;
}

const DEFAULT_TEMPLATE_KEY = 'defaultTemplateId';

export function getDefaultTemplate(): Template {
  const stored = localStorage.getItem(DEFAULT_TEMPLATE_KEY);
  if (stored) {
    const found = TEMPLATES.find((t) => t.id === stored);
    if (found) return found;
  }
  return TEMPLATES[0]; // Next.js (Tailwind)
}

/** Available project templates */
export const TEMPLATES: Template[] = [
  {
    id: 'nextjs-basic',
    name: 'Next.js (Tailwind)',
    description: 'The most flexible, especially for web apps. A great default if unsure.',
    local: 'static-marketing-site-starter',
    repo: 'https://github.com/ship-studio/static-marketing-site-starter',
    category: 'web',
  },
  {
    id: 'nextjs-plain-css',
    name: 'Next.js (Vanilla)',
    description: 'Styled with vanilla CSS — best for people who write their own styles.',
    local: 'nextjs-plain-css-starter',
    repo: 'https://github.com/ship-studio/nextjs-plain-css-starter',
    category: 'web',
  },
  {
    id: 'astro-html',
    name: 'Astro (Vanilla)',
    description: 'Best for visual editing — a fast site styled with plain CSS, click to edit.',
    local: 'astro-html-starter',
    repo: 'https://github.com/ship-studio/astro-html-starter',
    category: 'web',
  },
  {
    id: 'astro-basic',
    name: 'Astro (Tailwind)',
    description: 'Best for agent-first marketing sites, styled with Tailwind.',
    local: 'astro-static-marketing-site-starter',
    repo: 'https://github.com/ship-studio/astro-static-marketing-site-starter',
    category: 'web',
  },
  {
    id: 'sveltekit-basic',
    name: 'SvelteKit',
    description: 'Best for snappy, interactive apps with minimal JS and fast loads.',
    local: 'sveltekit-static-marketing-site-starter',
    repo: 'https://github.com/ship-studio/sveltekit-static-marketing-site-starter',
    category: 'web',
  },
  {
    id: 'html-basic',
    name: 'HTML/CSS/JS',
    description: 'A plain site with no framework or build step — just HTML, CSS, and JS.',
    local: 'html-starter',
    repo: 'https://github.com/ship-studio/html-starter',
    category: 'web',
    skipInstall: true,
  },
  {
    id: 'expo-mobile',
    name: 'Expo',
    description: 'An iOS and Android app. The easiest mobile path.',
    local: 'expo-starter',
    repo: 'https://github.com/ship-studio/expo-starter',
    category: 'mobile',
  },
  {
    id: 'react-native-mobile',
    name: 'React Native',
    description: 'An iOS and Android app with full native control.',
    local: 'react-native-starter',
    repo: 'https://github.com/ship-studio/react-native-starter',
    category: 'mobile',
  },
  {
    id: 'flutter-mobile',
    name: 'Flutter',
    description: 'An iOS and Android app built with Flutter.',
    local: 'flutter-starter',
    repo: 'https://github.com/ship-studio/flutter-starter',
    category: 'mobile',
    skipInstall: true,
  },
  {
    id: 'shopify-theme',
    name: 'Shopify Theme',
    description: 'An online store theme that previews against your real store.',
    local: 'shopify-theme-starter',
    repo: 'https://github.com/ship-studio/shopify-theme-starter',
    category: 'other',
    skipInstall: true,
  },
  {
    id: 'eve-agent',
    name: 'Eve Agent',
    description: "An AI agent built on Vercel's Eve framework, with a web chat UI.",
    local: 'eve-agent-starter',
    repo: 'https://github.com/ship-studio/eve-agent-starter',
    category: 'other',
  },
  {
    id: 'blank',
    name: 'Blank Project',
    description: 'An empty folder. Start completely from scratch.',
    repo: '',
    category: 'other',
  },
];

/** Picker sections, in display order. */
export const TEMPLATE_GROUPS: { id: TemplateCategory; label: string }[] = [
  { id: 'web', label: 'Websites & web apps' },
  { id: 'mobile', label: 'Mobile apps' },
  { id: 'other', label: 'Other' },
];

/** Form wizard steps before creation starts */
export type FormStep = 'select-template' | 'enter-name';

/** Creation progress steps */
export type Step = CreationStep;

/** Step definitions with display labels */
export const STEPS: { id: Step; label: string }[] = [
  { id: 'clone', label: 'Copy template' },
  { id: 'init', label: 'Initialize project' },
  { id: 'install', label: 'Install dependencies' },
  { id: 'done', label: 'Done' },
];

/** User-facing status messages for each creation step */
export const STATUS_MESSAGES: Record<Step, string> = {
  clone: 'Copying template...',
  init: 'Setting up project...',
  install: 'Installing dependencies... This may take a minute.',
  done: 'Almost done...',
};

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

interface UseProjectCreationParams {
  onComplete: (projectPath: string) => void;
  onCancel: () => void;
}

export function useProjectCreation({ onComplete, onCancel }: UseProjectCreationParams) {
  // ---- State ----
  const [formStep, setFormStep] = useState<FormStep>('select-template');
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(getDefaultTemplate());
  const [projectName, setProjectName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [currentStep, setCurrentStep] = useState<Step>('clone');
  const [error, setError] = useState<string | null>(null);
  const [createdProjectPath, setCreatedProjectPath] = useState<string | null>(null);
  /**
   * Set when this project is being created to rebuild a site into it.
   *
   * Carried through creation rather than applied afterwards because the
   * hand-off has to happen in the same breath as `onComplete` — that call
   * opens the workspace, and a prompt queued after it has already missed the
   * terminal it was meant for.
   */
  const [migrationUrl, setMigrationUrl] = useState<string | null>(null);
  /** Your name, GitHub owner and the optional "About this project" answers. */
  const [kitAnswers, setKitAnswers] = useState<KitAnswers>({});
  /** GitHub logins and organisations this workspace can create repos under. */
  const [githubOwners, setGithubOwners] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const defaults = await defaultKitAnswers();
      const orgs = defaults.githubOwner ? await getGitHubOrgs().catch(() => []) : [];
      if (cancelled) return;
      setKitAnswers((current) => ({ ...defaults, ...current }));
      setGithubOwners([defaults.githubOwner, ...orgs].filter((o): o is string => !!o));
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const updateKitAnswer = useCallback((key: keyof KitAnswers, value: string) => {
    setKitAnswers((current) => ({ ...current, [key]: value }));
  }, []);

  // Template zip state
  const [zipFile, setZipFile] = useState<File | null>(null); // From browser file picker
  const [zipPath, setZipPath] = useState<string | null>(null); // From Tauri drag-drop
  const [zipFileName, setZipFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // ---- Refs ----
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);

  // ---- Computed values ----
  const hasZipTemplate = zipFile || zipPath;
  const displayZipName = zipFile?.name || zipFileName;

  // ---- Tauri drag-drop listener effect ----
  useEffect(() => {
    if (formStep !== 'select-template' || isCreating) return;

    let unlistenDrop: (() => void) | null = null;
    let unlistenOver: (() => void) | null = null;
    let unlistenLeave: (() => void) | null = null;

    const setupListeners = async () => {
      // Listen for file drop
      unlistenDrop = await listen<{ paths: string[]; position: { x: number; y: number } }>(
        'tauri://drag-drop',
        (event) => {
          if (event.payload.paths && event.payload.paths.length > 0) {
            const path = event.payload.paths[0];
            if (path.endsWith('.zip')) {
              const fileName = basename(path) || 'template.zip';
              setZipPath(path);
              setZipFileName(fileName);
              setZipFile(null); // Clear browser File object
              setSelectedTemplate(null);
              setError(null);
            } else {
              setError('Please drop a .zip file');
            }
          }
          setIsDragging(false);
        }
      );

      // Listen for drag-over to show visual feedback
      unlistenOver = await listen('tauri://drag-over', () => {
        setIsDragging(true);
      });

      unlistenLeave = await listen('tauri://drag-leave', () => {
        setIsDragging(false);
      });
    };

    void setupListeners();

    return () => {
      unlistenDrop?.();
      unlistenOver?.();
      unlistenLeave?.();
    };
  }, [formStep, isCreating]);

  // ---- Handlers ----

  /** Retry just the npm install step (project already cloned + initialized) */
  const retryInstall = async () => {
    if (!createdProjectPath) return;

    setError(null);
    setCurrentStep('install');

    try {
      await runNpmInstall(createdProjectPath);

      setCurrentStep('done');
      await new Promise((r) => setTimeout(r, 800));
      onComplete(createdProjectPath);
    } catch (err) {
      trackError('project_install_retry', err, 'Dashboard');
      setError(friendlyProcessError(err, CREATE_FLOW_EXIT_MESSAGES));
    }
  };

  const handleCreate = async () => {
    if (!selectedTemplate) {
      setError('Please select a template');
      return;
    }

    let safeName: string;
    try {
      safeName = await checkProjectName(projectName);
    } catch (err) {
      setError(err instanceof ProjectNameError ? err.message : String(err));
      return;
    }

    setIsCreating(true);
    setError(null);
    setCurrentStep('clone');

    try {
      const projectPath = await scaffoldProject(
        selectedTemplate,
        safeName,
        (step, path) => {
          setCurrentStep(step);
          if (step !== 'clone') setCreatedProjectPath(path);
        },
        kitAnswers
      );

      // Small delay before opening
      await new Promise((r) => setTimeout(r, 800));

      if (migrationUrl) {
        // Write the starting status and drop the measuring tool into the
        // project, then queue the brief. A failure here must not lose the
        // project the user just waited for — they still have a scaffolded
        // repo, and the migration can be restarted from the palette.
        try {
          await initMigration(projectPath, migrationUrl);
          // Tell the agent where its own rebuild will be served, rather than
          // leaving it to discover a port. The template decides this, and the
          // project has just been scaffolded from one, so it is knowable now.
          const port = await getDevServerPort(projectPath).catch(() => null);
          queueHandoff(
            projectPath,
            buildMigrationPrompt(migrationUrl, port ? `http://localhost:${port}/` : undefined)
          );
        } catch (err) {
          logger.warn('[ProjectCreation] Could not start the migration', {
            error: String(err),
          });
          setError(
            'The project was created, but the migration could not be started. Open it and try again from the command palette.'
          );
        }
      } else {
        // What they wrote in "What we're building" becomes the agent's first
        // message, so the work starts without typing it again.
        const kickoff = kickoffPrompt(kitAnswers);
        if (kickoff) queueHandoff(projectPath, kickoff);
      }

      onComplete(projectPath);
    } catch (err) {
      trackError('project_create', err, 'Dashboard');
      setError(friendlyProcessError(err, CREATE_FLOW_EXIT_MESSAGES));
    }
  };

  const handleCreateFromZip = async () => {
    if (!zipFile && !zipPath) {
      setError('Please select a zip template');
      return;
    }

    let safeName: string;
    try {
      safeName = await checkProjectName(projectName);
    } catch (err) {
      setError(err instanceof ProjectNameError ? err.message : String(err));
      return;
    }

    setIsCreating(true);
    setError(null);
    setCurrentStep('clone');

    try {
      // Extract template - pass either zipData (from browser) or zipPath (from Tauri drop)
      let zipData: number[] | null = null;
      if (zipFile) {
        const arrayBuffer = await zipFile.arrayBuffer();
        zipData = Array.from(new Uint8Array(arrayBuffer));
      }

      const projectPath = await invoke<string>('extract_template_zip', {
        projectName: safeName,
        zipData: zipData,
        zipPath: zipPath,
      });

      // Remove .git folder if present
      setCurrentStep('init');
      await invoke('remove_git_history', { projectPath });

      // Ensure .shiplite/ is gitignored
      await invoke('ensure_gitignore_has_shipstudio', { projectPath });

      // Install dependencies (skip if no package.json, e.g. HTML-only zip)
      setCreatedProjectPath(projectPath);
      let hasPackageJson = false;
      try {
        const { readTextFile } = await import('@tauri-apps/plugin-fs');
        await readTextFile(`${projectPath}/package.json`);
        hasPackageJson = true;
      } catch {
        // No package.json - skip install
      }

      if (hasPackageJson) {
        setCurrentStep('install');
        await runNpmInstall(projectPath);
      }

      await setUpNewProject(projectPath, { projectName: safeName, ...kitAnswers });
      const kickoff = kickoffPrompt(kitAnswers);
      if (kickoff) queueHandoff(projectPath, kickoff);
      setCurrentStep('done');

      // Small delay before opening
      await new Promise((r) => setTimeout(r, 800));
      onComplete(projectPath);
    } catch (err) {
      trackError('project_create_zip', err, 'Dashboard');
      setError(friendlyProcessError(err, CREATE_FLOW_EXIT_MESSAGES));
    }
  };

  const getStepStatus = (stepId: Step): 'pending' | 'active' | 'done' => {
    const stepOrder = STEPS.map((s) => s.id);
    const currentIndex = stepOrder.indexOf(currentStep);
    const stepIndex = stepOrder.indexOf(stepId);

    if (stepIndex < currentIndex) return 'done';
    if (stepIndex === currentIndex) return 'active';
    return 'pending';
  };

  const handleTemplateSelect = (template: Template) => {
    setSelectedTemplate(template);
    // Clear all zip state when selecting built-in template
    setZipFile(null);
    setZipPath(null);
    setZipFileName(null);
  };

  const handleContinue = () => {
    if (selectedTemplate || zipFile || zipPath) {
      setFormStep('enter-name');
      setError(null);
    }
  };

  const handleBack = () => {
    setFormStep('select-template');
    setError(null);
  };

  // ---- Drag & drop / file handlers ----

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // Need to set dropEffect for the drop to work
    e.dataTransfer.dropEffect = 'copy';
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // Only set dragging to false if we're leaving the drop zone entirely
    const rect = dropZoneRef.current?.getBoundingClientRect();
    if (rect) {
      const { clientX, clientY } = e;
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        setIsDragging(false);
      }
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      if (file.name.endsWith('.zip')) {
        setZipFile(file);
        setSelectedTemplate(null); // Clear built-in template selection
        setError(null);
      } else {
        setError('Please drop a .zip file');
      }
    }
  }, []);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (file.name.endsWith('.zip')) {
        setZipFile(file);
        setSelectedTemplate(null); // Clear built-in template selection
        setError(null);
      } else {
        setError('Please select a .zip file');
      }
    }
  }, []);

  const handleRemoveZip = useCallback(() => {
    setZipFile(null);
    setZipPath(null);
    setZipFileName(null);
    setSelectedTemplate(getDefaultTemplate()); // Restore default template selection
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const saveDefaultTemplate = useCallback((templateId: string) => {
    localStorage.setItem(DEFAULT_TEMPLATE_KEY, templateId);
  }, []);

  const defaultTemplateId = getDefaultTemplate().id;

  // ---- Public API ----

  return {
    // State
    formStep,
    selectedTemplate,
    projectName,
    setProjectName,
    isCreating,
    currentStep,
    error,
    createdProjectPath,
    isDragging,
    migrationUrl,
    setMigrationUrl,
    kitAnswers,
    updateKitAnswer,
    githubOwners,

    // Refs
    fileInputRef,
    dropZoneRef,

    // Computed
    hasZipTemplate,
    displayZipName,

    // Handlers
    handleCreate,
    handleCreateFromZip,
    handleTemplateSelect,
    handleContinue,
    handleBack,
    retryInstall,
    getStepStatus,

    // Drag / drop / file handlers
    handleDragEnter,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleFileSelect,
    handleRemoveZip,

    // Zip state setters (for community template download flow)
    setZipPath,
    setZipFileName,
    setError,

    // Default template
    saveDefaultTemplate,
    defaultTemplateId,

    // Callbacks passed through
    onCancel,
  };
}
