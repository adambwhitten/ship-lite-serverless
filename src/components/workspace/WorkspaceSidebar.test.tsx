import type { ComponentProps, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ModalProvider } from '../../contexts/ModalContext';
import { PaletteContextProvider } from '../CommandPalette/paletteContext';
import { sessionRegistry } from '../../lib/sessionRegistry';
import type { PullRequestInfo } from '../../lib/branches';
import { mockInvokeResponse } from '../../test/setup';
import { WorkspaceSidebar } from './WorkspaceSidebar';

const PROJECT_PATH = '/tmp/rail-project';
const OTHER_PATH = '/tmp/other-project';

function Providers({ children }: { children: ReactNode }) {
  return (
    <ModalProvider>
      <PaletteContextProvider>{children}</PaletteContextProvider>
    </ModalProvider>
  );
}

function railProps(
  overrides: Partial<ComponentProps<typeof WorkspaceSidebar>> = {}
): ComponentProps<typeof WorkspaceSidebar> {
  return {
    isHomeActive: false,
    onGoHome: vi.fn(),
    onOpenProjectPicker: vi.fn(),
    showNavigationControls: false,
    projects: [],
    currentProjectPath: PROJECT_PATH,
    currentProjectName: 'rail-project',
    onSelectProject: vi.fn(),
    terminalTabs: [
      { id: 1, agentId: 'claude-code', sessionId: 'session-1' },
      { id: 2, agentId: 'terminal', sessionId: 'session-2' },
    ],
    activeTerminalTab: 1,
    tabTitles: new Map(),
    attentionTabs: new Set(),
    maxTabs: 5,
    onSelectTab: vi.fn(),
    onAddTab: vi.fn(),
    onCloseTab: vi.fn(),
    hasDevServer: false,
    isRestartingDevServer: false,
    devServerRunning: false,
    ...overrides,
  };
}

function pr(overrides: Partial<PullRequestInfo>): PullRequestInfo {
  return {
    number: 12,
    title: 'Tighten hero spacing',
    headRef: 'feat/hero',
    baseRef: 'main',
    author: 'me',
    state: 'OPEN',
    mergeable: 'MERGEABLE',
    isDraft: false,
    url: 'https://github.com/acme/site/pull/12',
    createdAt: '2026-10-01T00:00:00Z',
    ...overrides,
  } as PullRequestInfo;
}

describe('WorkspaceSidebar rail', () => {
  beforeEach(() => {
    localStorage.clear();
    mockInvokeResponse('list_accounts', []);
    mockInvokeResponse('get_project_account_id', null);
    mockInvokeResponse('get_active_account_id', 'default');
    sessionRegistry._resetForTests();
    sessionRegistry.setTerminalTabs(
      PROJECT_PATH,
      [
        { id: 1, agentId: 'claude-code', sessionId: 'session-1', status: 'thinking' },
        { id: 2, agentId: 'terminal', sessionId: 'session-2', status: 'running' },
      ],
      0
    );
  });

  afterEach(() => {
    localStorage.clear();
    sessionRegistry._resetForTests();
  });

  it('lists agents and terminals as flat rows and selects one on click', async () => {
    const props = railProps();
    render(<WorkspaceSidebar {...props} />, { wrapper: Providers });

    const project = screen.getByRole('region', { name: 'rail-project' });
    expect(within(project).getByRole('button', { name: 'Claude Code' })).toHaveAttribute(
      'aria-current',
      'true'
    );
    await userEvent.click(within(project).getByRole('button', { name: 'Terminal' }));
    expect(props.onSelectTab).toHaveBeenCalledWith(2);
  });

  it('has no Pinned section, search box, or per-section add buttons', () => {
    render(<WorkspaceSidebar {...railProps()} />, { wrapper: Providers });
    expect(screen.queryByText(/^Pinned$/i)).not.toBeInTheDocument();
    // Projects mode has no agents list (that's the switch's other side).
    expect(screen.queryByRole('region', { name: 'Lite Bots' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Open command palette' })).not.toBeInTheDocument();
    expect(screen.queryByText('Add new agent')).not.toBeInTheDocument();
  });

  it('starts the default agent from New Agent', async () => {
    const props = railProps();
    render(<WorkspaceSidebar {...props} />, { wrapper: Providers });
    await userEvent.click(screen.getByRole('button', { name: /New Agent/ }));
    expect(props.onAddTab).toHaveBeenCalledWith();
  });

  it('hides New Agent at the tab limit', () => {
    render(<WorkspaceSidebar {...railProps({ maxTabs: 2 })} />, { wrapper: Providers });
    expect(screen.queryByRole('button', { name: /New Agent/ })).not.toBeInTheDocument();
  });

  it('creates a specific agent or terminal from the project menu', async () => {
    const props = railProps();
    render(<WorkspaceSidebar {...props} />, { wrapper: Providers });

    await userEvent.click(screen.getByRole('button', { name: 'rail-project actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'New Codex agent' }));
    expect(props.onAddTab).toHaveBeenCalledWith('codex');

    await userEvent.click(screen.getByRole('button', { name: 'rail-project actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'New terminal' }));
    expect(props.onAddTab).toHaveBeenCalledWith('terminal');
  });

  it('shows the current branch with its pull request and opens the PR view', async () => {
    const onViewPRs = vi.fn();
    render(
      <WorkspaceSidebar
        {...railProps({ currentBranch: 'feat/hero', openPRs: [pr({ isDraft: true })], onViewPRs })}
      />,
      { wrapper: Providers }
    );

    const branch = screen.getByRole('button', { name: 'feat/hero' });
    expect(within(branch).getByText('#12')).toBeInTheDocument();
    expect(branch.querySelector('.rail-pr.is-draft')).not.toBeNull();
    await userEvent.click(branch);
    expect(onViewPRs).toHaveBeenCalled();
  });

  it('lists open PRs for other branches by title', () => {
    render(
      <WorkspaceSidebar
        {...railProps({ currentBranch: 'main', openPRs: [pr({})], onViewPRs: vi.fn() })}
      />,
      { wrapper: Providers }
    );
    const row = screen.getByRole('button', { name: 'Tighten hero spacing' });
    expect(row.querySelector('.rail-pr.is-open')).not.toBeNull();
  });

  it('marks uncommitted work on the current branch', () => {
    render(
      <WorkspaceSidebar
        {...railProps({
          currentBranch: 'main',
          hasUncommittedChanges: true,
          onViewBranches: vi.fn(),
        })}
      />,
      { wrapper: Providers }
    );
    const branch = screen.getByRole('button', { name: 'main' });
    expect(within(branch).getByText('edited')).toBeInTheDocument();
  });

  it('shows other open projects as single rows that reopen on their last tab', async () => {
    sessionRegistry.setTerminalTabs(
      OTHER_PATH,
      [{ id: 7, agentId: 'claude-code', sessionId: 'other-session', status: 'running' }],
      0
    );
    const onSelectProjectTab = vi.fn();
    render(<WorkspaceSidebar {...railProps({ onSelectProjectTab })} />, { wrapper: Providers });

    const others = await screen.findByRole('region', { name: 'Other projects' });
    await userEvent.click(within(others).getByRole('button', { name: 'other-project' }));
    expect(onSelectProjectTab).toHaveBeenCalledWith(OTHER_PATH, 'other-session');
  });

  it('opens rename from the project menu', async () => {
    const onRenameProject = vi.fn().mockResolvedValue(undefined);
    render(<WorkspaceSidebar {...railProps({ onRenameProject })} />, { wrapper: Providers });

    await userEvent.click(screen.getByRole('button', { name: 'rail-project actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Rename…' }));
    expect(await screen.findByLabelText('Project name')).toBeInTheDocument();
  });

  it('closes a tab from its hover action', async () => {
    const props = railProps();
    render(<WorkspaceSidebar {...props} />, { wrapper: Providers });
    await userEvent.click(screen.getByRole('button', { name: 'Close Terminal' }));
    expect(props.onCloseTab).toHaveBeenCalledWith(2);
  });

  it('renames a tab inline on double-click', async () => {
    const onRenameTab = vi.fn();
    render(<WorkspaceSidebar {...railProps({ onRenameTab })} />, { wrapper: Providers });

    await userEvent.dblClick(screen.getByRole('button', { name: 'Claude Code' }));
    const input = screen.getByRole('textbox', { name: 'Rename' });
    await userEvent.clear(input);
    await userEvent.type(input, 'Hero fixes{Enter}');
    expect(onRenameTab).toHaveBeenCalledWith(1, 'Hero fixes');
  });

  it('keeps a way back when the rail is hidden inside a project', async () => {
    const onToggleSidebar = vi.fn();
    const props = railProps({ isSidebarHidden: true, onToggleSidebar });
    render(<WorkspaceSidebar {...props} />, { wrapper: Providers });
    await userEvent.click(screen.getByRole('button', { name: 'Show sidebar' }));
    expect(onToggleSidebar).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'New agent' }));
    expect(props.onAddTab).toHaveBeenCalledWith();
  });

  it('switches workspace from the footer menu', async () => {
    mockInvokeResponse('list_accounts', [
      { id: 'default', name: 'Personal', color: '#0a84ff', is_default: true, created_at: 0 },
      { id: 'agency', name: 'Acme', color: '#bf5af2', is_default: false, created_at: 0 },
    ]);
    mockInvokeResponse('set_active_account_id', null);
    const onGoHome = vi.fn();
    render(<WorkspaceSidebar {...railProps({ onGoHome, onSwitchAccount: vi.fn() })} />, {
      wrapper: Providers,
    });

    await userEvent.click(await screen.findByRole('button', { name: 'Workspace: Personal' }));
    await userEvent.click(screen.getByRole('menuitem', { name: /Acme/ }));
    await waitFor(() => expect(onGoHome).toHaveBeenCalled());
  });
});
