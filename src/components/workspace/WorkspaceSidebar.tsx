/**
 * WorkspaceSidebar — the left rail.
 *
 * Deliberately flat, after Cursor's agent sidebar: one-line rows with a small
 * status glyph, a label and a quiet right-hand meta. The current project shows
 * its agents, terminals, branches / pull requests and dev server as rows; every
 * other open project is a single row underneath. Creation and management live
 * in the project's `···` menu instead of per-section headers and buttons.
 *
 * @module components/workspace/WorkspaceSidebar
 */

import { WorkMenu, WorkMenuItems } from '../projectKit/WorkMenu';
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import {
  AddIcon,
  BranchIcon,
  ChevronIcon,
  CloseIcon,
  PasteIcon,
  FileTextIcon,
  EditFieldIcon,
  EditIcon,
  FolderOpenIcon,
  GlobeIcon,
  HomeIcon,
  MoreHorizontalIcon,
  NewWorkspaceIcon,
  PanelLeftIcon,
  PlusIcon,
  PullRequestIcon,
  SearchIcon,
  ResetIcon,
  SettingsIcon,
  SwitchWorkspaceIcon,
  LoginIcon,
  TerminalIcon,
} from '@/components/icons';
import { IconButton } from '../primitives/IconButton';
import { PanelResizeHandle } from '../primitives/PanelResizeHandle';
import { Dropdown, DropdownDivider, DropdownItem } from '../primitives/Dropdown';
import { BrowserDropdown } from '../preview/BrowserDropdown';
import { FlagLoader } from '../brand/FlagLoader';
import { NewAccountModal } from '../accounts/NewAccountModal';
import { RenameProjectModal } from '../dashboard/RenameProjectModal';
import { ProjectSettingsModal } from './ProjectSettingsModal';
import { useModal } from '../../contexts/ModalContext';
import { useOpenPalette } from '../CommandPalette/paletteContext';
import { useWindowDrag } from '../../hooks/useWindowDrag';
import { ALL_AGENTS, TERMINAL, getAgentById } from '../../lib/agent';
import { getDevServerPort, setDevServerPort } from '../../lib/project';
import { preferredPortForProject } from '../../lib/ports';
import type { WorktreeInfo } from '../../lib/worktrees';
import type { BranchInfo, PullRequestInfo } from '../../lib/branches';
import {
  familyRootOf,
  ensureFamilyRoot,
  subscribeFamilyRoots,
  familyRootsVersion,
} from '../../lib/worktreeFamilies';
import type { TerminalTab } from '../../hooks/useTerminalManagement';
import type { PinnedProjectRow } from '../../hooks/usePinnedProjects';
import { useActiveAccount } from '../../hooks/useActiveAccount';
import { useCommands } from '../../commands/useCommands';
import { kbd } from '../../lib/shortcuts';
import { basename } from '../../lib/paths';
import { asCommandError, formatCommandError } from '../../lib/errors';
import { useOptionalToast } from '../../contexts/ToastContext';
import {
  CLAUDE_PLAN_LABELS,
  claudeLoginHealth,
  claudeLoginSummary,
  listClaudeLogins,
  setActiveAccountId,
  type Account,
  type ClaudeLogin,
} from '../../lib/accounts';
import { ClaudeConnectModal } from '../dashboard/ClaudeConnectModal';
import { AccountAvatar } from '../accounts/AccountAvatar';
import {
  sessionRegistry,
  type SessionTerminalTab,
  type TabStatus,
} from '../../lib/sessionRegistry';
import { getActiveProjectOrder, subscribeActiveProjectOrder } from '../../lib/activeProjectOrder';

interface Props {
  // Home / navigation
  isHomeActive: boolean;
  onGoHome: () => void;
  onOpenProjectPicker: () => void;
  isSidebarHidden?: boolean;
  onToggleSidebar?: () => void;
  /** Hide the sidebar-owned navigation row when the workspace titlebar owns it. */
  showNavigationControls?: boolean;
  /** Which top-level destination is showing. Defaults to Home. */
  activeNav?: 'home' | 'workflows' | 'inbox';
  /** Open the Workflows page. Hides the nav button when omitted. */
  onGoWorkflows?: () => void;
  /** Open the Inbox. Hides the nav button when omitted. */
  onGoInbox?: () => void;
  /** Unread findings, rendered as a badge on the Inbox button. */
  inboxUnreadCount?: number;

  // Projects
  /** Pinned projects. The rail no longer has a Pinned section; pinned
   *  projects with a live session simply appear among the open projects. */
  projects: PinnedProjectRow[];
  currentProjectPath: string | null;
  currentProjectName: string | null;
  onSelectProject: (projectPath: string) => void;
  /** Close a project session (stops its dev server and PTYs). */
  onCloseProject?: (projectPath: string) => void;
  onUnpinProject?: (projectPath: string) => void;
  onReorderProjects?: (orderedPaths: string[]) => Promise<void> | void;
  onRenameProject?: (projectPath: string, newName: string) => Promise<void>;
  onTogglePinProject?: (projectPath: string, shouldPin: boolean) => void | Promise<void>;
  /** Switch to another project and focus one of its tabs (by session id). */
  onSelectProjectTab?: (projectPath: string, tabSessionId: string) => void;

  // Terminal tabs (current project)
  terminalTabs: TerminalTab[];
  activeTerminalTab: number;
  tabTitles: Map<number, string>;
  attentionTabs: Set<number>;
  maxTabs: number;
  onSelectTab: (id: number) => void;
  onAddTab: (agentId?: string) => void;
  onCloseTab: (id: number) => void;
  /** Commit a manual rename of a tab. Empty string restores the PTY title. */
  onRenameTab?: (id: number, name: string) => void;

  // Dev server
  hasDevServer: boolean;
  isRestartingDevServer: boolean;
  devServerRunning: boolean;
  onOpenDevServerLogs?: () => void;
  onRestartDevServer?: () => void;
  devServerUrl?: string;
  isProjectDevServerRunning?: (projectPath: string) => boolean;
  onStopDevServer?: (projectPath: string) => void | Promise<void>;

  // Git
  /** All worktrees of the current repository (main first). */
  worktrees?: WorktreeInfo[];
  /** Open the "New worktree" modal. */
  onAddWorktree?: () => void;
  currentBranch?: string | null;
  branches?: BranchInfo[];
  openPRs?: PullRequestInfo[];
  hasUncommittedChanges?: boolean;
  /** Show the Branches view. */
  onViewBranches?: () => void;
  /** Show the Pull Requests view. */
  onViewPRs?: () => void;

  /** Private meeting records attached to the current project. */
  contextCount?: number;
  onOpenContext?: () => void;
  /** Open the Brief popup (where the project stands, from its docs). */
  onOpenBrief?: () => void;
  /** Start the New Project wizard. */
  onCreateProject?: () => void;

  /** Open the workspace manager (accounts / logins per client). */
  onSwitchAccount?: () => void;
}

type Glyph = 'thinking' | 'attention' | 'active' | 'idle' | 'muted';

/** One status language for every tab row, current project or not. */
function tabGlyph(tab: { attention?: boolean; status?: TabStatus }): Glyph {
  if (tab.attention || tab.status === 'crashed') return 'attention';
  if (tab.status === 'exited') return 'muted';
  if (tab.status === 'thinking') return 'thinking';
  return 'active';
}

function projectGlyph(tabs: ReadonlyArray<SessionTerminalTab>, status: string): Glyph {
  if (tabs.some((t) => t.attention || t.status === 'crashed') || status === 'error') {
    return 'attention';
  }
  if (tabs.some((t) => t.status === 'thinking')) return 'thinking';
  if (status === 'active' && tabs.some((t) => t.status !== 'exited')) return 'active';
  return 'idle';
}

/** Compact age: "now", "4m", "3h", "2d". */
function shortAgo(timestamp: number | undefined): string | undefined {
  if (!timestamp) return undefined;
  const minutes = Math.floor((Date.now() - timestamp) / 60_000);
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

function hostOf(url: string | undefined): string {
  if (!url) return 'Dev server';
  try {
    return new URL(url).host;
  } catch {
    return 'Dev server';
  }
}

function prState(pr: PullRequestInfo): 'draft' | 'open' | 'merged' | 'closed' {
  if (pr.state === 'MERGED') return 'merged';
  if (pr.state === 'CLOSED') return 'closed';
  return pr.isDraft ? 'draft' : 'open';
}

const PR_STATE_LABEL = { draft: 'Draft', open: 'Open', merged: 'Merged', closed: 'Closed' };

export const WorkspaceSidebar = memo(function WorkspaceSidebar({
  isHomeActive,
  activeNav,
  onGoHome,
  onOpenProjectPicker,
  isSidebarHidden,
  onToggleSidebar,
  showNavigationControls = true,
  currentProjectPath,
  currentProjectName,
  onSelectProject,
  onCloseProject,
  onRenameProject,
  onSelectProjectTab,
  terminalTabs,
  activeTerminalTab,
  tabTitles,
  attentionTabs,
  maxTabs,
  onSelectTab,
  onAddTab,
  onCloseTab,
  onRenameTab,
  hasDevServer,
  isRestartingDevServer,
  devServerRunning,
  onOpenDevServerLogs,
  onRestartDevServer,
  devServerUrl,
  isProjectDevServerRunning,
  onStopDevServer,
  worktrees,
  onAddWorktree,
  currentBranch,
  branches,
  openPRs,
  hasUncommittedChanges,
  onViewBranches,
  onViewPRs,
  contextCount = 0,
  onOpenContext,
  onOpenBrief,
  onCreateProject,
  onSwitchAccount,
}: Props) {
  const appSettingsModal = useModal('settings');
  const projectSettingsModal = useModal('sidebarProjectSettings');
  const renameModal = useModal('sidebarProjectRename');
  const { showToast } = useOptionalToast();
  const [sidebarWidth, setSidebarWidth] = useState(240);
  const [settingsTarget, setSettingsTarget] = useState<{ path: string; name: string } | null>(null);
  const [settingsPort, setSettingsPort] = useState<number | null>(null);
  const [renameTarget, setRenameTarget] = useState<{ path: string; name: string } | null>(null);
  const [newWorkspaceOpen, setNewWorkspaceOpen] = useState(false);
  const [switchingWorkspaceId, setSwitchingWorkspaceId] = useState<string | null>(null);
  const { activeAccount, accounts } = useActiveAccount(currentProjectPath);
  // Claude login per workspace, re-read whenever the switcher opens (stored
  // state only — no network).
  const [claudeLogins, setClaudeLogins] = useState<ClaudeLogin[]>([]);
  const [reconnectClaudeFor, setReconnectClaudeFor] = useState<Account | null>(null);
  const refreshClaudeLogins = useCallback(() => {
    listClaudeLogins()
      .then((logins) => setClaudeLogins(logins ?? []))
      .catch(() => {});
  }, []);
  useEffect(refreshClaudeLogins, [refreshClaudeLogins, activeAccount?.id]);
  const loginFor = (id: string) => claudeLogins.find((l) => l.accountId === id);
  const activeLoginHealth = activeAccount ? claudeLoginHealth(loginFor(activeAccount.id)) : 'ok';
  const openPalette = useOpenPalette();
  const windowDrag = useWindowDrag();

  // ---------------------------------------------------------------- modals

  const openProjectSettings = useCallback(
    async (path: string, name: string) => {
      try {
        const saved = await getDevServerPort(path);
        setSettingsTarget({ path, name });
        setSettingsPort(saved ?? preferredPortForProject(path));
        projectSettingsModal.open();
      } catch (error) {
        showToast(
          `Couldn't load settings for ${name}: ${formatCommandError(asCommandError(error))}`,
          'error'
        );
      }
    },
    [projectSettingsModal, showToast]
  );

  const saveProjectSettings = useCallback(
    async (port: number) => {
      if (!settingsTarget) return;
      try {
        await setDevServerPort(settingsTarget.path, port);
        showToast('Project settings saved', 'success');
      } catch (error) {
        showToast(
          `Couldn't save settings for ${settingsTarget.name}: ${formatCommandError(asCommandError(error))}`,
          'error'
        );
      }
    },
    [settingsTarget, showToast]
  );

  const openRename = useCallback(
    (path: string, name: string) => {
      if (!onRenameProject) return;
      setRenameTarget({ path, name });
      renameModal.open();
    },
    [onRenameProject, renameModal]
  );

  useEffect(() => {
    if (!projectSettingsModal.isOpen) {
      setSettingsTarget(null);
      setSettingsPort(null);
    }
  }, [projectSettingsModal.isOpen]);

  useEffect(() => {
    if (!renameModal.isOpen) setRenameTarget(null);
  }, [renameModal.isOpen]);

  // ------------------------------------------------------------ workspaces

  const selectWorkspace = useCallback(
    async (account: Account) => {
      if (switchingWorkspaceId || account.id === activeAccount?.id) return;
      setSwitchingWorkspaceId(account.id);
      try {
        await setActiveAccountId(account.id);
        // Projects are scoped to the workspace — land on its dashboard.
        onGoHome();
      } catch (error) {
        showToast(
          `Failed to switch workspace: ${formatCommandError(asCommandError(error))}`,
          'error'
        );
      } finally {
        setSwitchingWorkspaceId(null);
      }
    },
    [activeAccount?.id, onGoHome, showToast, switchingWorkspaceId]
  );

  useCommands(
    () =>
      onSwitchAccount
        ? [
            {
              id: 'workspace.switch',
              title: 'Manage workspaces…',
              icon: <SwitchWorkspaceIcon size={14} />,
              category: 'action' as const,
              keywords: ['workspace', 'account', 'switch', 'profile', 'org', 'client'],
              run: () => onSwitchAccount(),
            },
            {
              id: 'workspace.new',
              title: 'New workspace…',
              icon: <NewWorkspaceIcon size={14} />,
              category: 'action' as const,
              keywords: ['workspace', 'account', 'new', 'create', 'profile', 'client'],
              run: () => setNewWorkspaceOpen(true),
            },
          ]
        : [],
    [onSwitchAccount]
  );

  useCommands(
    () =>
      onRenameProject && currentProjectPath
        ? [
            {
              id: 'project.rename',
              title: 'Rename project…',
              icon: <EditFieldIcon size={14} />,
              category: 'action' as const,
              when: 'project' as const,
              keywords: ['project', 'rename', 'name', 'folder'],
              run: () =>
                openRename(currentProjectPath, currentProjectName ?? basename(currentProjectPath)),
            },
          ]
        : [],
    [onRenameProject, currentProjectPath, currentProjectName, openRename]
  );

  // ------------------------------------------------------- registry data

  const registryVersion = useSyncExternalStore(
    sessionRegistry.subscribeSimple,
    () => sessionRegistry.getVersion(),
    () => 0
  );
  const familiesVersion = useSyncExternalStore(
    subscribeFamilyRoots,
    familyRootsVersion,
    familyRootsVersion
  );
  const activeProjectOrder = useSyncExternalStore(
    subscribeActiveProjectOrder,
    getActiveProjectOrder,
    getActiveProjectOrder
  );

  useEffect(() => {
    void registryVersion;
    for (const s of sessionRegistry.snapshotAll()) ensureFamilyRoot(s.projectPath);
    if (currentProjectPath) ensureFamilyRoot(currentProjectPath);
  }, [registryVersion, currentProjectPath]);

  const currentFamily = currentProjectPath !== null ? familyRootOf(currentProjectPath) : null;

  const currentRegistryTabs = useMemo(() => {
    void registryVersion;
    const map = new Map<number, SessionTerminalTab>();
    const snap = currentProjectPath ? sessionRegistry.snapshot(currentProjectPath) : null;
    for (const t of snap?.terminalTabs ?? []) map.set(t.id, t);
    return map;
  }, [currentProjectPath, registryVersion]);

  /** Every other open repository (main checkout + worktrees fold into one row). */
  const otherProjects = useMemo(() => {
    void registryVersion;
    void familiesVersion;
    const families = new Map<string, ReturnType<typeof sessionRegistry.snapshotAll>>();
    for (const snap of sessionRegistry.snapshotAll()) {
      const family = familyRootOf(snap.projectPath);
      if (family === currentFamily) continue;
      const list = families.get(family);
      if (list) list.push(snap);
      else families.set(family, [snap]);
    }
    const rows = [...families.entries()].map(([family, members]) => {
      const tabs = members.flatMap((m) => m.terminalTabs);
      const primary = members.find((m) => m.projectPath === family) ?? members[0];
      return {
        path: family,
        name: basename(family) || 'Project',
        glyph: projectGlyph(
          tabs,
          members.some((m) => m.status === 'active') ? 'active' : primary.status
        ),
        // Reopen on the tab that was focused last.
        focusSessionId: primary.terminalTabs[primary.activeTabIndex]?.sessionId,
        members: members.map((m) => m.projectPath),
      };
    });
    rows.sort((a, b) => {
      const ar = activeProjectOrder.indexOf(a.path);
      const br = activeProjectOrder.indexOf(b.path);
      if (ar >= 0 || br >= 0) {
        if (ar < 0) return 1;
        if (br < 0) return -1;
        if (ar !== br) return ar - br;
      }
      return a.name.localeCompare(b.name);
    });
    return rows;
  }, [registryVersion, familiesVersion, currentFamily, activeProjectOrder]);

  // ---------------------------------------------------------- current rows

  const atMaxTabs = terminalTabs.length >= maxTabs;

  const tabRows = useMemo(() => {
    const counts = new Map<string, number>();
    return terminalTabs.map((tab) => {
      const agent = getAgentById(tab.agentId);
      const n = (counts.get(agent.id) ?? 0) + 1;
      counts.set(agent.id, n);
      const reg = currentRegistryTabs.get(tab.id);
      const title = tabTitles.get(tab.id)?.trim();
      return {
        tab,
        isTerminal: agent.id === TERMINAL.id,
        label: title || (n > 1 ? `${agent.displayName} ${n}` : agent.displayName),
        glyph: tabGlyph({ attention: attentionTabs.has(tab.id), status: reg?.status }),
        meta: shortAgo(reg?.lastActivityAt),
      };
    });
  }, [terminalTabs, currentRegistryTabs, tabTitles, attentionTabs]);

  /** Branch rows: the checked-out branch, other worktrees, then open PRs whose
   *  branch isn't already on screen. A branch with a PR carries its number. */
  const gitRows = useMemo(() => {
    const prs = openPRs ?? [];
    const prFor = (branch: string | null | undefined) =>
      branch ? prs.find((pr) => pr.headRef === branch) : undefined;
    const rows: Array<{
      key: string;
      kind: 'branch' | 'pr';
      label: string;
      meta?: string;
      state?: ReturnType<typeof prState>;
      tone?: 'live';
      isCurrent?: boolean;
      title?: string;
      onSelect?: () => void;
    }> = [];
    const shown = new Set<string>();

    if (currentBranch) {
      const info = branches?.find((b) => b.name === currentBranch);
      const pr = prFor(currentBranch);
      const ahead = info?.aheadOfMain ?? 0;
      rows.push({
        key: `branch-${currentBranch}`,
        kind: pr ? 'pr' : 'branch',
        state: pr ? prState(pr) : undefined,
        label: currentBranch,
        isCurrent: true,
        meta: pr
          ? `#${pr.number}`
          : info?.isDefault
            ? 'live'
            : hasUncommittedChanges
              ? 'edited'
              : ahead > 0
                ? `↑${ahead}`
                : undefined,
        tone: info?.isDefault && !pr ? ('live' as const) : undefined,
        title: pr ? `${pr.title} — ${PR_STATE_LABEL[prState(pr)]}` : 'Current branch',
        onSelect: pr ? onViewPRs : onViewBranches,
      });
      shown.add(currentBranch);
    }

    for (const wt of worktrees ?? []) {
      const name = wt.branch ?? wt.head;
      if (wt.isCurrent || shown.has(name)) continue;
      const pr = prFor(wt.branch);
      rows.push({
        key: `wt-${wt.path}`,
        kind: pr ? 'pr' : 'branch',
        state: pr ? prState(pr) : undefined,
        label: name,
        meta: pr ? `#${pr.number}` : 'worktree',
        title: `Switch to worktree ${name}`,
        onSelect: () => onSelectProject(wt.path),
      });
      shown.add(name);
    }

    for (const pr of prs) {
      if (shown.has(pr.headRef)) continue;
      rows.push({
        key: `pr-${pr.number}`,
        kind: 'pr',
        state: prState(pr),
        label: pr.title || pr.headRef,
        meta: `#${pr.number}`,
        title: `${pr.headRef} → ${pr.baseRef} — ${PR_STATE_LABEL[prState(pr)]}`,
        onSelect: onViewPRs,
      });
    }
    return rows;
  }, [
    currentBranch,
    branches,
    openPRs,
    worktrees,
    hasUncommittedChanges,
    onViewBranches,
    onViewPRs,
    onSelectProject,
  ]);

  // ---------------------------------------------------------------- menus

  const closeFamily = useCallback(
    (family: string) => {
      if (!onCloseProject) return;
      const members = sessionRegistry
        .snapshotAll()
        .filter((s) => familyRootOf(s.projectPath) === family)
        .map((s) => s.projectPath);
      for (const path of members.length > 0 ? members : [family]) onCloseProject(path);
    },
    [onCloseProject]
  );

  const projectMenuItems = (path: string, name: string, isCurrent: boolean): ReactNode => {
    const devRunning = isProjectDevServerRunning
      ? isProjectDevServerRunning(path)
      : isCurrent && devServerRunning;
    return (
      <>
        {isCurrent && !atMaxTabs && (
          <>
            {ALL_AGENTS.map((agent) => (
              <DropdownItem
                key={agent.id}
                icon={<EditIcon size={14} />}
                onSelect={() => onAddTab(agent.id)}
              >
                New {agent.displayName} agent
              </DropdownItem>
            ))}
            <DropdownItem icon={<TerminalIcon size={14} />} onSelect={() => onAddTab(TERMINAL.id)}>
              New terminal
            </DropdownItem>
          </>
        )}
        {isCurrent && onAddWorktree && (
          <DropdownItem icon={<BranchIcon size={14} />} onSelect={onAddWorktree}>
            New worktree…
          </DropdownItem>
        )}
        {isCurrent && onOpenContext && (
          <DropdownItem icon={<PasteIcon size={14} />} onSelect={onOpenContext}>
            Context…
          </DropdownItem>
        )}
        {isCurrent && onOpenBrief && (
          <DropdownItem icon={<FileTextIcon size={14} />} onSelect={onOpenBrief}>
            Brief…
          </DropdownItem>
        )}
        {isCurrent && <WorkMenuItems />}
        {isCurrent && <DropdownDivider />}
        <DropdownItem
          icon={<SettingsIcon size={14} />}
          onSelect={() => void openProjectSettings(path, name)}
        >
          Project settings…
        </DropdownItem>
        {onRenameProject && (
          <DropdownItem icon={<EditFieldIcon size={14} />} onSelect={() => openRename(path, name)}>
            Rename…
          </DropdownItem>
        )}
        {onStopDevServer && devRunning && (
          <DropdownItem icon={<GlobeIcon size={14} />} onSelect={() => void onStopDevServer(path)}>
            Stop dev server
          </DropdownItem>
        )}
        {onCloseProject && (
          <>
            <DropdownDivider />
            <DropdownItem icon={<CloseIcon size={14} />} onSelect={() => closeFamily(path)}>
              Close project
            </DropdownItem>
          </>
        )}
      </>
    );
  };

  // --------------------------------------------------------------- layout

  const resizeSidebar = useCallback((clientX: number) => {
    setSidebarWidth(Math.max(180, Math.min(clientX, 420)));
  }, []);
  const resizeSidebarBy = useCallback((delta: number) => {
    setSidebarWidth((w) => Math.max(180, Math.min(w + delta, 420)));
  }, []);

  const sidebarStyle = {
    width: sidebarWidth,
    '--workspace-sidebar-width': isSidebarHidden
      ? 'var(--rail-collapsed-width)'
      : `${sidebarWidth}px`,
  } as CSSProperties;

  const currentName =
    currentProjectName ?? (currentProjectPath ? basename(currentProjectPath) : null);

  return (
    <>
      <aside
        className={`workspace-sidebar rail${isSidebarHidden ? ' is-hidden is-collapsed' : ''}`}
        aria-label="Projects"
        style={sidebarStyle}
      >
        {isSidebarHidden && (
          <CollapsedRail
            onExpand={onToggleSidebar}
            onNewAgent={currentProjectPath && !atMaxTabs ? () => onAddTab() : undefined}
            onSearch={() => openPalette()}
            onGoHome={onGoHome}
            isHomeActive={isHomeActive && (activeNav ?? 'home') === 'home'}
            onOpenProjectPicker={onOpenProjectPicker}
            account={activeAccount}
            onManageWorkspaces={onSwitchAccount}
            onOpenSettings={appSettingsModal.open}
            dragHandlers={windowDrag}
          />
        )}
        {showNavigationControls && !isSidebarHidden && (
          <div
            className="workspace-sidebar-top-row rail-top-row"
            onMouseDown={windowDrag.onMouseDown}
            onDoubleClick={windowDrag.onDoubleClick}
          >
            {onToggleSidebar && (
              <IconButton
                variant="ghost"
                className="workspace-sidebar-toggle"
                icon={<PanelLeftIcon size={14} />}
                onClick={onToggleSidebar}
                title={isSidebarHidden ? 'Show sidebar' : 'Hide sidebar'}
                aria-label={isSidebarHidden ? 'Show sidebar' : 'Hide sidebar'}
              />
            )}
            <IconButton
              variant="ghost"
              className="workspace-sidebar-search"
              icon={<SearchIcon size={14} />}
              onClick={() => openPalette()}
              title={`Search projects, actions, settings (${kbd('mod', 'K')})`}
              aria-label="Search"
            />
          </div>
        )}

        {!isSidebarHidden && (
          <>
            <div className="rail-scroll workspace-sidebar-scroll">
              {
                <>
                  <ul className="rail-list rail-nav">
                    <RailRow
                      icon={<HomeIcon size={14} />}
                      label="Home"
                      isActive={isHomeActive}
                      onSelect={onGoHome}
                    />
                    {onCreateProject && (
                      <RailRow
                        icon={<PlusIcon size={14} />}
                        label="New Project"
                        onSelect={onCreateProject}
                      />
                    )}
                    {currentProjectPath && !atMaxTabs && (
                      <RailRow
                        icon={<EditIcon size={14} />}
                        label="New Agent"
                        meta={kbd('mod', 'T')}
                        onSelect={() => onAddTab()}
                        actions={<WorkMenu className="rail-action" />}
                      />
                    )}
                    <RailRow
                      icon={<FolderOpenIcon size={14} />}
                      label="Open Project"
                      meta={kbd('mod', 'O')}
                      onSelect={onOpenProjectPicker}
                    />
                  </ul>

                  {currentProjectPath && currentName && (
                    <section className="rail-group" aria-label={currentName}>
                      <RailGroupHeader
                        label={currentName}
                        menu={projectMenuItems(currentProjectPath, currentName, true)}
                      />
                      <ul className="rail-list">
                        {tabRows.map((row) => (
                          <RailRow
                            key={row.tab.id}
                            icon={
                              row.isTerminal ? (
                                <TerminalIcon size={13} />
                              ) : (
                                <StatusGlyph glyph={row.glyph} />
                              )
                            }
                            glyph={row.glyph}
                            label={row.label}
                            meta={row.meta}
                            isActive={row.tab.id === activeTerminalTab}
                            onSelect={() => onSelectTab(row.tab.id)}
                            onClose={
                              terminalTabs.length > 1 ? () => onCloseTab(row.tab.id) : undefined
                            }
                            closeLabel={`Close ${row.label}`}
                            onRename={
                              onRenameTab ? (name) => onRenameTab(row.tab.id, name) : undefined
                            }
                          />
                        ))}
                        {gitRows.map((row) => (
                          <RailRow
                            key={row.key}
                            icon={
                              row.kind === 'pr' ? (
                                <span className={`rail-pr is-${row.state}`}>
                                  <PullRequestIcon size={13} />
                                </span>
                              ) : (
                                <span className="rail-branch">
                                  <BranchIcon size={13} />
                                </span>
                              )
                            }
                            label={row.label}
                            meta={row.meta}
                            metaTone={row.tone}
                            title={row.title}
                            onSelect={row.onSelect}
                          />
                        ))}
                        {onOpenContext && (
                          <RailRow
                            icon={<PasteIcon size={13} />}
                            label="Context"
                            meta={contextCount > 0 ? String(contextCount) : undefined}
                            title="Outside context for this project — meetings, emails, screenshots, files"
                            onSelect={onOpenContext}
                          />
                        )}
                        {(hasDevServer || isRestartingDevServer) && (
                          <RailRow
                            icon={
                              <StatusGlyph
                                glyph={
                                  isRestartingDevServer
                                    ? 'thinking'
                                    : devServerRunning
                                      ? 'active'
                                      : 'idle'
                                }
                              />
                            }
                            label={hostOf(devServerUrl)}
                            meta={isRestartingDevServer ? 'restarting' : undefined}
                            title="Dev server logs"
                            onSelect={onOpenDevServerLogs}
                            actions={
                              <>
                                {onRestartDevServer && !isRestartingDevServer && (
                                  <IconButton
                                    variant="ghost"
                                    className="rail-action"
                                    icon={<ResetIcon size={11} />}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onRestartDevServer();
                                    }}
                                    aria-label="Restart dev server"
                                    title="Restart dev server"
                                  />
                                )}
                                {devServerUrl && (
                                  <BrowserDropdown
                                    url={devServerUrl}
                                    buttonClassName="rail-action"
                                    buttonVariant="ghost"
                                    iconOnly
                                  />
                                )}
                              </>
                            }
                          />
                        )}
                        {onOpenBrief && (
                          <RailRow
                            icon={<FileTextIcon size={13} />}
                            label="Brief"
                            title="Where this project stands: current state, decisions, handoffs"
                            onSelect={onOpenBrief}
                          />
                        )}
                      </ul>
                    </section>
                  )}

                  {otherProjects.length > 0 && (
                    <section className="rail-group" aria-label="Other projects">
                      <RailGroupHeader
                        label={currentProjectPath ? 'Other Projects' : 'Open Projects'}
                      />
                      <ul className="rail-list">
                        {otherProjects.map((p) => (
                          <RailRow
                            key={p.path}
                            icon={<StatusGlyph glyph={p.glyph} />}
                            glyph={p.glyph}
                            label={p.name}
                            onSelect={() =>
                              p.focusSessionId && onSelectProjectTab
                                ? onSelectProjectTab(p.path, p.focusSessionId)
                                : onSelectProject(p.path)
                            }
                            menu={projectMenuItems(p.path, p.name, false)}
                          />
                        ))}
                      </ul>
                    </section>
                  )}
                </>
              }
            </div>

            <div className="rail-footer">
              {activeAccount && onSwitchAccount ? (
                <Dropdown
                  side="top"
                  portal
                  onOpenChange={(open) => open && refreshClaudeLogins()}
                  menuClassName="rail-workspace-menu"
                  trigger={(p) => (
                    <button
                      type="button"
                      className="rail-workspace"
                      {...p}
                      aria-label={`Workspace: ${activeAccount.name}`}
                    >
                      <AccountAvatar account={activeAccount} className="rail-workspace-dot" />
                      <span className="rail-workspace-name">{activeAccount.name}</span>
                      {activeLoginHealth !== 'ok' && (
                        <span
                          className={`account-claude-dot is-${activeLoginHealth}`}
                          title={claudeLoginSummary(loginFor(activeAccount.id))}
                        />
                      )}
                      <ChevronIcon size={10} />
                    </button>
                  )}
                >
                  {accounts.map((account) => (
                    <DropdownItem
                      key={account.id}
                      active={account.id === activeAccount.id}
                      disabled={switchingWorkspaceId !== null}
                      icon={
                        <AccountAvatar account={account} className="rail-workspace-dot is-small" />
                      }
                      onSelect={() => void selectWorkspace(account)}
                    >
                      <span className="rail-workspace-option">
                        <span className="rail-workspace-option-name">{account.name}</span>
                        {account.plan && (
                          <span className="rail-workspace-option-plan">
                            {CLAUDE_PLAN_LABELS[account.plan]}
                          </span>
                        )}
                        <span
                          className={`account-claude-dot is-${claudeLoginHealth(loginFor(account.id))}`}
                          title={claudeLoginSummary(loginFor(account.id))}
                        />
                      </span>
                    </DropdownItem>
                  ))}
                  <DropdownDivider />
                  {activeLoginHealth !== 'ok' && (
                    <DropdownItem
                      icon={<LoginIcon size={14} />}
                      onSelect={() => setReconnectClaudeFor(activeAccount)}
                    >
                      Reconnect Claude…
                    </DropdownItem>
                  )}
                  <DropdownItem
                    icon={<AddIcon size={14} />}
                    onSelect={() => setNewWorkspaceOpen(true)}
                  >
                    New workspace…
                  </DropdownItem>
                  <DropdownItem
                    icon={<SwitchWorkspaceIcon size={14} />}
                    onSelect={() => onSwitchAccount()}
                  >
                    Manage workspaces…
                  </DropdownItem>
                </Dropdown>
              ) : (
                <span className="rail-workspace-spacer" />
              )}
              <IconButton
                variant="ghost"
                className="rail-footer-settings workspace-sidebar-settings"
                icon={<SettingsIcon size={13} />}
                onClick={appSettingsModal.open}
                title="App settings"
                aria-label="App settings"
              />
            </div>
          </>
        )}
      </aside>
      {reconnectClaudeFor && (
        <ClaudeConnectModal
          workspaceName={reconnectClaudeFor.name}
          accountId={reconnectClaudeFor.id}
          reconnect={loginFor(reconnectClaudeFor.id)?.source !== 'none'}
          initialEmail={loginFor(reconnectClaudeFor.id)?.email}
          onSuccess={(email) => {
            setReconnectClaudeFor(null);
            refreshClaudeLogins();
            showToast(email ? `Connected Claude as ${email}` : 'Connected Claude', 'success');
          }}
          onClose={() => setReconnectClaudeFor(null)}
        />
      )}
      <NewAccountModal
        isOpen={newWorkspaceOpen}
        onClose={() => setNewWorkspaceOpen(false)}
        onCreated={() => setNewWorkspaceOpen(false)}
      />
      {!isSidebarHidden && (
        <PanelResizeHandle
          value={sidebarWidth}
          min={180}
          max={420}
          label="Resize sidebar"
          onResize={resizeSidebar}
          onResizeBy={resizeSidebarBy}
        />
      )}
      {settingsTarget && settingsPort !== null && (
        <ProjectSettingsModal
          key={settingsTarget.path}
          modalId="sidebarProjectSettings"
          currentPort={settingsPort}
          onSave={(port) => void saveProjectSettings(port)}
        />
      )}
      {renameTarget && onRenameProject && (
        <RenameProjectModal
          key={renameTarget.path}
          isOpen={renameModal.isOpen}
          onClose={() => renameModal.close()}
          currentName={renameTarget.name}
          onRename={(name) => onRenameProject(renameTarget.path, name)}
        />
      )}
    </>
  );
});

// ------------------------------------------------------------------ pieces

function StatusGlyph({ glyph }: { glyph: Glyph }) {
  if (glyph === 'thinking') {
    return <FlagLoader className="rail-loader" size={14} label="Working" />;
  }
  return <span className={`rail-dot is-${glyph}`} aria-hidden />;
}

function RailGroupHeader({ label, menu }: { label: string; menu?: ReactNode }) {
  return (
    <div className="rail-group-header">
      <span className="rail-group-label" title={label}>
        {label}
      </span>
      {menu && (
        <Dropdown
          align="right"
          portal
          menuClassName="rail-menu"
          trigger={(p) => (
            <button
              type="button"
              className="rail-more"
              {...p}
              aria-label={`${label} actions`}
              title="Actions"
            >
              <MoreHorizontalIcon size={14} />
            </button>
          )}
        >
          {menu}
        </Dropdown>
      )}
    </div>
  );
}

interface RailRowProps {
  icon: ReactNode;
  label: string;
  glyph?: Glyph;
  meta?: string;
  /** `live`: the branch publishes straight to production. */
  metaTone?: 'live';
  title?: string;
  isActive?: boolean;
  onSelect?: () => void;
  onClose?: () => void;
  closeLabel?: string;
  onRename?: (name: string) => void;
  /** Hover actions rendered before the close button. */
  actions?: ReactNode;
  /** A `···` menu shown on hover. */
  menu?: ReactNode;
}

function RailRow({
  icon,
  label,
  glyph,
  meta,
  metaTone,
  title,
  isActive,
  onSelect,
  onClose,
  closeLabel,
  onRename,
  actions,
  menu,
}: RailRowProps) {
  const [editing, setEditing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  const commit = (value: string) => {
    setEditing(false);
    if (value.trim() !== label) onRename?.(value.trim());
  };

  const onKeyDown = (e: KeyboardEvent<HTMLLIElement>) => {
    if (editing || !onSelect) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect();
    }
  };

  const stop = (e: MouseEvent) => e.stopPropagation();

  return (
    <li
      className={`rail-row${isActive ? ' is-active' : ''}${glyph === 'attention' ? ' is-attention' : ''}${onSelect ? ' is-clickable' : ''}`}
      role={onSelect ? 'button' : undefined}
      aria-label={onSelect ? label : undefined}
      tabIndex={onSelect ? 0 : undefined}
      aria-current={isActive ? 'true' : undefined}
      title={title}
      onClick={editing ? undefined : onSelect}
      onKeyDown={onKeyDown}
      onDoubleClick={onRename ? () => setEditing(true) : undefined}
    >
      <span className="rail-icon">{icon}</span>
      {editing ? (
        <input
          ref={inputRef}
          className="rail-rename"
          defaultValue={label}
          aria-label="Rename"
          onClick={stop}
          onBlur={(e) => commit(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit(e.currentTarget.value);
            if (e.key === 'Escape') setEditing(false);
            e.stopPropagation();
          }}
        />
      ) : (
        <span className="rail-label">{label}</span>
      )}
      {meta && <span className={`rail-meta${metaTone ? ` is-${metaTone}` : ''}`}>{meta}</span>}
      {(actions || menu || onClose) && !editing && (
        <span className="rail-hover" onClick={stop}>
          {actions}
          {menu && (
            <Dropdown
              align="right"
              portal
              menuClassName="rail-menu"
              trigger={(p) => (
                <button type="button" className="rail-more" {...p} aria-label={`${label} actions`}>
                  <MoreHorizontalIcon size={13} />
                </button>
              )}
            >
              {menu}
            </Dropdown>
          )}
          {onClose && (
            <button
              type="button"
              className="rail-more"
              onClick={onClose}
              aria-label={closeLabel ?? `Close ${label}`}
              title="Close"
            >
              <CloseIcon size={11} />
            </button>
          )}
        </span>
      )}
    </li>
  );
}

// -------------------------------------------------------- collapsed strip

interface CollapsedRailProps {
  onExpand?: () => void;
  onNewAgent?: () => void;
  onSearch: () => void;
  onGoHome: () => void;
  isHomeActive: boolean;
  onOpenProjectPicker: () => void;
  account: Account | null | undefined;
  onManageWorkspaces?: () => void;
  onOpenSettings: () => void;
  dragHandlers: ReturnType<typeof useWindowDrag>;
}

/**
 * The rail when hidden: an icon strip, so every destination — and the way
 * back to the full rail — is always one click away. Never zero-width.
 */
function CollapsedRail({
  onExpand,
  onNewAgent,
  onSearch,
  onGoHome,
  isHomeActive,
  onOpenProjectPicker,
  account,
  onManageWorkspaces,
  onOpenSettings,
  dragHandlers,
}: CollapsedRailProps) {
  const item = (
    label: string,
    icon: ReactNode,
    onClick: (() => void) | undefined,
    active = false,
    badge = false
  ) =>
    onClick && (
      <button
        type="button"
        className={`rail-strip-item${active ? ' is-active' : ''}`}
        onClick={onClick}
        aria-label={label}
        aria-current={active ? 'page' : undefined}
        title={label}
      >
        {icon}
        {badge && <span className="rail-strip-badge" aria-hidden />}
      </button>
    );

  return (
    <div className="rail-strip">
      {/* Leaves room for the traffic lights and drags the window. */}
      <div
        className="rail-strip-top"
        onMouseDown={dragHandlers.onMouseDown}
        onDoubleClick={dragHandlers.onDoubleClick}
      />
      <nav className="rail-strip-items" aria-label="Navigation">
        {item('Show sidebar', <PanelLeftIcon size={16} />, onExpand)}
        {onNewAgent ? (
          <button
            type="button"
            className="rail-strip-new"
            onClick={onNewAgent}
            aria-label="New agent"
            title="New agent (⌘T)"
          >
            <PlusIcon size={18} />
          </button>
        ) : (
          <button
            type="button"
            className="rail-strip-new"
            onClick={onOpenProjectPicker}
            aria-label="Open project"
            title="Open project"
          >
            <PlusIcon size={18} />
          </button>
        )}
        {item('Search', <SearchIcon size={17} />, onSearch)}
        {item('Home', <HomeIcon size={17} />, onGoHome, isHomeActive)}
        {item('Open project', <FolderOpenIcon size={17} />, onOpenProjectPicker)}
      </nav>
      <div className="rail-strip-bottom">
        {account && onManageWorkspaces && (
          <button
            type="button"
            className="rail-strip-item"
            onClick={onManageWorkspaces}
            aria-label={`Workspace: ${account.name}`}
            title={`Workspace: ${account.name}`}
          >
            <AccountAvatar account={account} className="rail-workspace-dot" />
          </button>
        )}
        {item('App settings', <SettingsIcon size={16} />, onOpenSettings)}
      </div>
    </div>
  );
}
