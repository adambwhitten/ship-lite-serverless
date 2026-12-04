/**
 * HomeComposer: the home screen's chat-style box. The user types what they
 * want; plain rules (`lib/homeIntent`) decide whether that opens an existing
 * project or starts a new one from a template, and anything that reads as a
 * task goes to a new agent tab there (`queueHandoff`, delivered by
 * `useFindingHandoff` once the workspace is up).
 *
 * The line under the box says what Enter will do, and the chip on the right
 * overrides it (another project, or a different template).
 *
 * @module components/dashboard/HomeComposer
 */

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Dropdown, DropdownDivider, DropdownItem } from '../primitives/Dropdown';
import { IconButton } from '../primitives/IconButton';
import { MenuButton } from '../primitives/MenuButton';
import { Spinner } from '../primitives/Spinner';
import {
  ArrowUpIcon,
  ChevronIcon,
  DownloadIcon,
  FolderIcon,
  PlusIcon,
  SearchIcon,
} from '@/components/icons';
import { useCommands } from '../../commands/useCommands';
import { useModal } from '../../contexts/ModalContext';
import { routeHomeIntent, type HomeRoute, type IntentProject } from '../../lib/homeIntent';
import {
  CREATE_FLOW_EXIT_MESSAGES,
  availableProjectSlug,
  scaffoldProject,
} from '../../lib/projectCreation';
import { queueHandoff } from '../../lib/workflowHandoff';
import { friendlyProcessError } from '../../lib/errors';
import { trackError } from '../../lib/analytics';
import type { Project } from '../../lib/project';
import {
  STATUS_MESSAGES,
  TEMPLATES,
  getDefaultTemplate,
  type Step,
} from '../../hooks/useProjectCreation';

const MAX_ROWS_PX = 168;
const RECENT_LIMIT = 8;
const WEB_TEMPLATES = TEMPLATES.filter((t) => t.category === 'web');

type Override = { kind: 'open'; path: string } | { kind: 'create'; templateId: string } | null;

interface HomeComposerProps {
  projects: IntentProject[];
  onSelectProject: (project: Project) => void;
  onProjectCreated: (projectPath: string) => void;
  onCreateProject: () => void;
  onImportProject?: () => void;
}

const templateName = (id: string) => TEMPLATES.find((t) => t.id === id)?.name ?? id;

/** Apply the chip's override to the routed result. */
function applyOverride(
  route: HomeRoute | null,
  override: Override,
  text: string,
  projects: IntentProject[]
): HomeRoute | null {
  if (!route || !override) return route;
  const prompt = text.trim();
  if (override.kind === 'open') {
    const project = projects.find((p) => p.path === override.path);
    if (!project) return route;
    const keepPrompt = route.kind === 'create' || route.prompt !== null;
    return { kind: 'open', project, prompt: keepPrompt ? prompt : null };
  }
  const name = route.kind === 'create' ? route.name : 'new-project';
  return { kind: 'create', templateId: override.templateId, name, prompt };
}

function describe(route: HomeRoute | null): string {
  if (!route) return 'Name a project to pick it up, or describe something new to build.';
  if (route.kind === 'open') {
    return route.prompt
      ? `Opens ${route.project.name} and gives this to a new agent.`
      : `Opens ${route.project.name}.`;
  }
  return `Creates ${route.name} from ${templateName(route.templateId)}, then gives this to a new agent.`;
}

export function HomeComposer({
  projects,
  onSelectProject,
  onProjectCreated,
  onCreateProject,
  onImportProject,
}: HomeComposerProps) {
  const [text, setText] = useState('');
  const [override, setOverride] = useState<Override>(null);
  const [step, setStep] = useState<Step | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const palette = useModal('commandPalette');

  const defaultTemplateId = getDefaultTemplate().id;
  const route = useMemo(
    () =>
      applyOverride(
        routeHomeIntent(
          text,
          projects,
          defaultTemplateId,
          TEMPLATES.map((t) => t.id)
        ),
        override,
        text,
        projects
      ),
    [text, projects, defaultTemplateId, override]
  );
  const recent = useMemo(
    () =>
      [...projects]
        .sort((a, b) => (b.last_opened ?? 0) - (a.last_opened ?? 0))
        .slice(0, RECENT_LIMIT),
    [projects]
  );
  const busy = step !== null;

  // Grow with the text, up to a few lines, then scroll.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, MAX_ROWS_PX)}px`;
  }, [text]);

  useCommands(
    () => [
      {
        id: 'home.focusComposer',
        title: 'Start something from the home screen',
        icon: <PlusIcon size={14} />,
        category: 'action' as const,
        when: 'home' as const,
        keywords: ['home', 'new', 'build', 'chat', 'composer', 'prompt'],
        run: () => inputRef.current?.focus(),
      },
    ],
    []
  );

  const reset = () => {
    setText('');
    setOverride(null);
    setError(null);
  };

  const submit = async () => {
    if (!route || busy) return;
    setError(null);
    if (route.kind === 'open') {
      if (route.prompt) queueHandoff(route.project.path, route.prompt);
      onSelectProject({ name: route.project.name, path: route.project.path, thumbnail: null });
      reset();
      return;
    }
    const template = TEMPLATES.find((t) => t.id === route.templateId) ?? getDefaultTemplate();
    try {
      const slug = await availableProjectSlug(route.name);
      setStep('clone');
      const path = await scaffoldProject(template, slug, (s) => setStep(s));
      queueHandoff(path, route.prompt);
      reset();
      onProjectCreated(path);
    } catch (err) {
      trackError('project_create', err, 'HomeComposer');
      setError(friendlyProcessError(err, CREATE_FLOW_EXIT_MESSAGES));
    } finally {
      setStep(null);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void submit();
    } else if (e.key === 'Escape' && text) {
      e.preventDefault();
      reset();
    }
  };

  const chipLabel = !route
    ? ''
    : route.kind === 'open'
      ? route.project.name
      : `New · ${templateName(route.templateId)}`;

  return (
    <div className="home-composer" data-education-id="search-projects">
      <div className={`home-composer-box ${busy ? 'is-busy' : ''}`}>
        <Dropdown
          side="bottom"
          trigger={(p) => (
            <IconButton
              {...p}
              variant="ghost"
              className="home-composer-plus"
              icon={<PlusIcon size={16} />}
              aria-label="More ways to start"
              disabled={busy}
            />
          )}
        >
          <DropdownItem icon={<PlusIcon size={14} />} onSelect={onCreateProject}>
            New Project...
          </DropdownItem>
          {onImportProject && (
            <DropdownItem icon={<DownloadIcon size={14} />} onSelect={onImportProject}>
              Import...
            </DropdownItem>
          )}
          <DropdownItem icon={<SearchIcon size={14} />} onSelect={() => palette.open()}>
            Search projects and actions...
          </DropdownItem>
        </Dropdown>

        <textarea
          ref={inputRef}
          className="home-composer-input"
          rows={1}
          value={text}
          placeholder="Build something new, or pick up a project"
          aria-label="What do you want to work on?"
          disabled={busy}
          onChange={(e) => {
            setText(e.target.value);
            if (!e.target.value.trim()) setOverride(null);
            setError(null);
          }}
          onKeyDown={onKeyDown}
        />

        {route && (
          <Dropdown
            align="right"
            side="bottom"
            trigger={(p) => (
              <MenuButton
                {...p}
                expanded={p['aria-expanded']}
                variant="ghost"
                className="home-composer-route"
                rightIcon={<ChevronIcon size={12} />}
                disabled={busy}
              >
                <span className="home-composer-route-label">{chipLabel}</span>
              </MenuButton>
            )}
          >
            {WEB_TEMPLATES.map((t) => (
              <DropdownItem
                key={t.id}
                icon={<PlusIcon size={14} />}
                active={route?.kind === 'create' && route.templateId === t.id}
                onSelect={() => setOverride({ kind: 'create', templateId: t.id })}
              >
                New · {t.name}
              </DropdownItem>
            ))}
            {recent.length > 0 && <DropdownDivider />}
            {recent.map((p) => (
              <DropdownItem
                key={p.path}
                icon={<FolderIcon size={14} />}
                active={route?.kind === 'open' && route.project.path === p.path}
                onSelect={() => setOverride({ kind: 'open', path: p.path })}
              >
                {p.name}
              </DropdownItem>
            ))}
          </Dropdown>
        )}

        <IconButton
          variant="primary"
          className="home-composer-send"
          icon={busy ? <Spinner size="sm" /> : <ArrowUpIcon size={16} />}
          aria-label="Go"
          disabled={!route || busy}
          onClick={() => void submit()}
        />
      </div>
      <p
        className={`home-composer-hint ${error ? 'is-error' : ''}`}
        role={error ? 'alert' : undefined}
        aria-live="polite"
      >
        {error ?? (step ? STATUS_MESSAGES[step] : describe(route))}
      </p>
    </div>
  );
}
