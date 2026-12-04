/**
 * SettingsModal - app-level settings accessible from the dashboard.
 *
 * Contains:
 * Laid out as a two-pane window (SettingsLayout): sections in a sidebar with
 * search, each a page of grouped rows. The rows below are the whole of it —
 * projects folder, shared libraries, the active workspace, appearance, the
 * commit behaviours, terminal/system, and the analytics opt-out.
 *
 * @module components/SettingsModal
 */

import { SegmentedControl } from '../primitives/SegmentedControl';
import { getThemePreference, setThemePreference, type ThemePreference } from '../../lib/theme';
import { useState, useEffect, useCallback } from 'react';
import { getVersion } from '@tauri-apps/api/app';
import { ModalFrame } from '../primitives/ModalFrame';
import { Button } from '../primitives/Button';
import { trackEvent } from '../../lib/analytics';
import { useOptionalToast } from '../../contexts/ToastContext';
import {
  DASHBOARD_VISIBILITY_CHANGED_EVENT,
  type DashboardVisibilityChangedDetail,
  getDashboardHeaderHidden,
  setDashboardHeaderHidden,
  APP_ICON_OPTIONS,
  type AppIcon,
  getAppIcon,
  setAppIcon,
  getTerminalGpuEnabled,
  setTerminalGpuEnabled,
  getElementBreadcrumbEnabled,
  getTeamSharingEnabled,
  setElementBreadcrumbEnabled,
  setTeamSharingEnabled,
  ELEMENT_BREADCRUMB_ENABLED_CHANGED_EVENT,
  getThumbnailsEnabled,
  setThumbnailsEnabled,
  getProjectsRoot,
  isCustomProjectsRoot,
  pickProjectsRoot,
  setProjectsRoot,
  listMovableProjects,
  moveProjectsToRoot,
  type MovableProjects,
} from '../../lib/settings';
import { asCommandError, formatCommandError } from '../../lib/errors';
import {
  BranchIcon,
  LayersIcon,
  ColorPickerIcon,
  InfoIcon,
  SettingsIcon,
  TerminalIcon,
} from '@/components/icons';
import { AccountAvatar } from '../accounts/AccountAvatar';
import { AccountSettingsModal } from '../accounts/AccountSettingsModal';
import {
  SettingsLayout,
  SettingsSwitch,
  type SettingsRowDef,
  type SettingsSectionDef,
} from './settings/SettingsLayout';
import { useActiveAccount } from '../../hooks/useActiveAccount';
import { useOpenModal } from '../../contexts/ModalContext';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';
import { takeRequestedSettingsSection } from '../../lib/settingsNavigation';
import { ShipLiteMark } from '../brand/ShipLiteMark';
import { TextButton } from '../primitives/TextButton';
import { changelogEntryFor, formatReleaseDate } from './Changelog';
import { PersonNameField } from './settings/PersonNameField';
import { FigmaConnectedFiles, FigmaPluginButton } from './settings/FigmaSettings';

const errMsg = (err: unknown) => formatCommandError(asCommandError(err));

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDashboardHeaderHiddenChange?: (hidden: boolean) => void;
  onCalendarHiddenChange?: (hidden: boolean) => void;
  onSlackCtaHiddenChange?: (hidden: boolean) => void;
  /** Called after the projects folder changes (and after a move) so the
   *  dashboard can re-list projects. */
  onProjectsRootChanged?: () => void;
}

/** Pending "move existing projects?" prompt state. */
interface MovePrompt {
  from: string;
  to: string;
  info: MovableProjects;
}

type SettingsSection = 'general' | 'appearance' | 'git' | 'figma' | 'system' | 'about';

const SECTION_IDS: SettingsSection[] = ['general', 'appearance', 'git', 'figma', 'system', 'about'];
const isSection = (id: string | null): id is SettingsSection =>
  !!id && (SECTION_IDS as string[]).includes(id);

export function SettingsModal({
  isOpen,
  onClose,
  onDashboardHeaderHiddenChange,
  onProjectsRootChanged,
}: SettingsModalProps) {
  const { showToast } = useOptionalToast();
  const openModal = useOpenModal();
  // Projects folder is per-workspace; reflect the active one in the label.
  const { activeAccount, accounts } = useActiveAccount();
  const multipleWorkspaces = accounts.length > 1;

  const [dashboardHeaderVisible, setLocalDashboardHeaderVisible] = useState(true);
  const [appIcon, setLocalAppIcon] = useState<AppIcon>('brand');
  const [terminalGpuEnabled, setLocalTerminalGpuEnabled] = useState(true);
  const [elementBreadcrumbEnabled, setLocalElementBreadcrumbEnabled] = useState(true);
  const [teamSharingEnabled, setLocalTeamSharingEnabled] = useState(true);
  const [thumbnailsOn, setLocalThumbnailsOn] = useState(true);
  const [activeSection, setActiveSection] = useState<SettingsSection>('general');
  const [workspaceSettingsOpen, setWorkspaceSettingsOpen] = useState(false);
  // The running build's own version — shown only once the app has reported it.
  const [appVersion, setAppVersion] = useState<string | null>(null);
  const { copy: copyVersion, isCopied: versionCopied } = useCopyToClipboard();

  useEffect(() => {
    if (!isOpen) return;
    void getVersion()
      .then(setAppVersion)
      .catch(() => setAppVersion(null));
  }, [isOpen]);
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>(getThemePreference);
  const [loading, setLoading] = useState(true);
  const [savingAppIcon, setSavingAppIcon] = useState(false);

  const [projectsRoot, setLocalProjectsRoot] = useState('');
  const [customRoot, setCustomRoot] = useState(false);
  const [savingRoot, setSavingRoot] = useState(false);
  const [movePrompt, setMovePrompt] = useState<MovePrompt | null>(null);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    void (async () => {
      const [
        headerHidden,
        selectedAppIcon,
        gpuEnabled,
        breadcrumbEnabled,
        sharingEnabled,
        thumbnails,
        root,
        custom,
      ] = await Promise.all([
        getDashboardHeaderHidden(),
        getAppIcon(),
        getTerminalGpuEnabled(),
        getElementBreadcrumbEnabled(),
        getTeamSharingEnabled(),
        getThumbnailsEnabled(),
        getProjectsRoot().catch(() => ''),
        isCustomProjectsRoot(),
      ]);
      if (!cancelled) {
        setLocalDashboardHeaderVisible(!headerHidden);
        setLocalAppIcon(selectedAppIcon);
        setLocalTerminalGpuEnabled(gpuEnabled);
        setLocalElementBreadcrumbEnabled(breadcrumbEnabled);
        setLocalTeamSharingEnabled(sharingEnabled);
        // `null` = not asked yet; the toggle reflects the default-on behavior
        // (the first auto-capture will show the in-app explainer).
        setLocalThumbnailsOn(thumbnails !== false);
        setLocalProjectsRoot(root);
        setCustomRoot(custom);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const requested = takeRequestedSettingsSection();
    setActiveSection(isSection(requested) ? requested : 'general');
  }, [isOpen]);

  // Keep either Settings modal instance in sync with inline home-screen hide
  // actions or changes made through the other Settings entry point.
  useEffect(() => {
    const handleVisibilityChanged = (event: Event) => {
      const detail = (event as CustomEvent<DashboardVisibilityChangedDetail>).detail;
      if (!detail) return;
      if (detail.key === 'dashboardHeader') setLocalDashboardHeaderVisible(!detail.hidden);
    };

    window.addEventListener(DASHBOARD_VISIBILITY_CHANGED_EVENT, handleVisibilityChanged);
    return () =>
      window.removeEventListener(DASHBOARD_VISIBILITY_CHANGED_EVENT, handleVisibilityChanged);
  }, []);

  // Keep the Appearance toggle in sync with previews and other Settings modal
  // instances that share the persisted preference.
  useEffect(() => {
    const handleElementBreadcrumbChanged = (event: Event) => {
      const detail = (event as CustomEvent<boolean>).detail;
      if (typeof detail === 'boolean') setLocalElementBreadcrumbEnabled(detail);
    };

    window.addEventListener(
      ELEMENT_BREADCRUMB_ENABLED_CHANGED_EVENT,
      handleElementBreadcrumbChanged
    );
    return () =>
      window.removeEventListener(
        ELEMENT_BREADCRUMB_ENABLED_CHANGED_EVENT,
        handleElementBreadcrumbChanged
      );
  }, []);

  const handleDashboardHeaderToggle = useCallback(() => {
    const newVisible = !dashboardHeaderVisible;
    setLocalDashboardHeaderVisible(newVisible);
    void setDashboardHeaderHidden(!newVisible);
    onDashboardHeaderHiddenChange?.(!newVisible);
  }, [dashboardHeaderVisible, onDashboardHeaderHiddenChange]);

  const handleAppIconChange = useCallback(
    async (nextIcon: AppIcon) => {
      if (nextIcon === appIcon || savingAppIcon) return;
      const previousIcon = appIcon;
      setLocalAppIcon(nextIcon);
      setSavingAppIcon(true);
      try {
        await setAppIcon(nextIcon);
      } catch (err) {
        setLocalAppIcon(previousIcon);
        showToast(errMsg(err), 'error');
      } finally {
        setSavingAppIcon(false);
      }
    },
    [appIcon, savingAppIcon, showToast]
  );

  const handleTerminalGpuToggle = useCallback(() => {
    const newEnabled = !terminalGpuEnabled;
    setLocalTerminalGpuEnabled(newEnabled);
    void setTerminalGpuEnabled(newEnabled);
    void trackEvent('setting_changed', {
      setting: 'terminal_gpu',
      value: newEnabled,
      $screen_name: 'Settings',
    });
  }, [terminalGpuEnabled]);

  const handleElementBreadcrumbToggle = useCallback(() => {
    const enabled = !elementBreadcrumbEnabled;
    setLocalElementBreadcrumbEnabled(enabled);
    void setElementBreadcrumbEnabled(enabled);
    void trackEvent('setting_changed', {
      setting: 'element_breadcrumb',
      value: enabled,
      $screen_name: 'Settings',
    });
  }, [elementBreadcrumbEnabled]);

  const handleTeamSharingToggle = useCallback(() => {
    const enabled = !teamSharingEnabled;
    setLocalTeamSharingEnabled(enabled);
    void setTeamSharingEnabled(enabled);
    void trackEvent('setting_changed', {
      setting: 'team_sharing',
      value: enabled,
      $screen_name: 'Settings',
    });
  }, [teamSharingEnabled]);

  const handleThumbnailsToggle = useCallback(() => {
    const newEnabled = !thumbnailsOn;
    setLocalThumbnailsOn(newEnabled);
    void setThumbnailsEnabled(newEnabled);
    void trackEvent('setting_changed', {
      setting: 'thumbnails',
      value: newEnabled,
      $screen_name: 'Settings',
    });
  }, [thumbnailsOn]);

  // Persist a new projects root, then offer to move existing projects over.
  const applyNewRoot = useCallback(
    async (newRoot: string) => {
      const previous = projectsRoot;
      if (!newRoot || newRoot === previous) return;
      setSavingRoot(true);
      try {
        await setProjectsRoot(newRoot);
        setLocalProjectsRoot(newRoot);
        setCustomRoot(true);
        onProjectsRootChanged?.();
        void trackEvent('setting_changed', {
          setting: 'projects_root',
          value: true,
          $screen_name: 'Settings',
        });
        showToast('Projects folder updated', 'success');

        // Offer to move any projects left behind in the previous folder.
        if (previous && previous !== newRoot) {
          const info = await listMovableProjects(previous, newRoot).catch(() => null);
          if (info && (info.movable.length || info.collisions.length || info.open.length)) {
            setMovePrompt({ from: previous, to: newRoot, info });
          }
        }
      } catch (err) {
        showToast(errMsg(err), 'error');
      } finally {
        setSavingRoot(false);
      }
    },
    [projectsRoot, onProjectsRootChanged, showToast]
  );

  const handleChangeFolder = useCallback(async () => {
    try {
      const picked = await pickProjectsRoot();
      if (picked) await applyNewRoot(picked);
    } catch (err) {
      showToast(errMsg(err), 'error');
    }
  }, [applyNewRoot, showToast]);

  const handleResetFolder = useCallback(async () => {
    setSavingRoot(true);
    try {
      await setProjectsRoot('');
      const root = await getProjectsRoot();
      setLocalProjectsRoot(root);
      setCustomRoot(false);
      onProjectsRootChanged?.();
      void trackEvent('setting_changed', {
        setting: 'projects_root',
        value: false,
        $screen_name: 'Settings',
      });
      showToast('Reset to the default projects folder', 'success');
    } catch (err) {
      showToast(errMsg(err), 'error');
    } finally {
      setSavingRoot(false);
    }
  }, [onProjectsRootChanged, showToast]);

  const handleConfirmMove = useCallback(async () => {
    if (!movePrompt) return;
    setMoving(true);
    try {
      const report = await moveProjectsToRoot(movePrompt.from, movePrompt.to);
      onProjectsRootChanged?.();
      void trackEvent('projects_moved', {
        moved_count: report.moved.length,
        skipped_count: report.skipped.length,
        $screen_name: 'Settings',
      });
      const movedMsg = `Moved ${report.moved.length} project${report.moved.length === 1 ? '' : 's'}`;
      const skipMsg = report.skipped.length ? `, skipped ${report.skipped.length}` : '';
      showToast(`${movedMsg}${skipMsg}`, report.skipped.length ? 'info' : 'success');
      setMovePrompt(null);
    } catch (err) {
      showToast(errMsg(err), 'error');
    } finally {
      setMoving(false);
    }
  }, [movePrompt, onProjectsRootChanged, showToast]);

  const sections: SettingsSectionDef<SettingsSection>[] = [
    { id: 'general', label: 'General', icon: <SettingsIcon size={16} />, navGroup: 'Ship Lite' },
    {
      id: 'appearance',
      label: 'Appearance',
      icon: <ColorPickerIcon size={16} />,
      navGroup: 'Ship Lite',
    },
    { id: 'git', label: 'Agent & Git', icon: <BranchIcon size={16} />, navGroup: 'Ship Lite' },
    { id: 'figma', label: 'Figma', icon: <LayersIcon size={16} />, navGroup: 'Ship Lite' },
    { id: 'system', label: 'System', icon: <TerminalIcon size={16} />, navGroup: 'This Mac' },
    { id: 'about', label: 'About', icon: <InfoIcon size={16} />, navGroup: 'This Mac' },
  ];

  const release = changelogEntryFor(appVersion);
  const openChangelog = () => openModal('changelog');

  const aboutHeader = (
    <div className="settings-about-hero">
      <span className="settings-about-mark">
        <ShipLiteMark size={40} />
      </span>
      <div className="settings-about-identity">
        <span className="settings-about-name">Ship Lite</span>
        {appVersion && (
          <span className="settings-about-version">
            Version {appVersion}
            {release && ` · ${formatReleaseDate(release.date)}`}
          </span>
        )}
      </div>
    </div>
  );

  const navFooter = (
    <TextButton className="settings-nav-changelog" onClick={openChangelog}>
      Changelog{appVersion ? ` · v${appVersion}` : ''}
    </TextButton>
  );

  const folderDescription =
    multipleWorkspaces && activeAccount
      ? `Where the ${activeAccount.name} workspace lists and creates projects. Each workspace can use its own folder.`
      : 'Where Ship Lite lists and creates your projects. Point this at an existing dev directory to keep everything in one place.';

  const rows: SettingsRowDef<SettingsSection>[] = [
    {
      id: 'projects-folder',
      section: 'general',
      group: 'Projects',
      label: 'Projects folder',
      // The folder itself is the description, as in a Mac's own settings; the
      // explanation stays searchable and shows on hover.
      description: (
        <span className="settings-folder-path" title={folderDescription}>
          {projectsRoot || 'Not set'}
          {!customRoot && projectsRoot ? ' (default)' : ''}
        </span>
      ),
      searchText: `projects folder directory location root ${folderDescription}`,
      control: (
        <div className="settings-folder">
          {customRoot && (
            <Button
              variant="ghost"
              size="compact"
              onClick={() => void handleResetFolder()}
              disabled={savingRoot}
            >
              Reset
            </Button>
          )}
          <Button
            size="compact"
            onClick={() => void handleChangeFolder()}
            disabled={savingRoot || loading}
          >
            Change
          </Button>
        </div>
      ),
    },
    {
      id: 'shared-libraries',
      section: 'general',
      group: 'Projects',
      label: 'Shared libraries',
      description:
        'Folders your agent brings along to every project in this workspace: brand docs, snippets, your own skills. Works with Claude Code.',
      searchText: 'shared libraries folders brand docs snippets skills add-dir',
      control: (
        <Button
          size="compact"
          onClick={() => {
            onClose();
            openModal('attachedLibraries');
          }}
        >
          Manage
        </Button>
      ),
    },
    ...(activeAccount
      ? [
          {
            id: 'workspace',
            section: 'general' as const,
            group: 'Workspace',
            label: (
              <span className="settings-workspace-label">
                <AccountAvatar account={activeAccount} className="settings-workspace-avatar" />
                {activeAccount.name}
              </span>
            ),
            description: 'Its name, picture, logins and credentials.',
            searchText: `workspace account profile picture logins credentials ${activeAccount.name}`,
            control: (
              <Button
                size="compact"
                className="settings-workspace-open"
                onClick={() => setWorkspaceSettingsOpen(true)}
              >
                Manage
              </Button>
            ),
          },
        ]
      : []),
    {
      id: 'theme',
      section: 'appearance',
      group: 'Theme',
      label: 'Appearance',
      description: 'Dark, light, or follow your Mac.',
      searchText: 'theme appearance dark light system mode',
      control: (
        <SegmentedControl<ThemePreference>
          value={themePreference}
          aria-label="Appearance"
          options={[
            { value: 'system', label: 'System' },
            { value: 'dark', label: 'Dark' },
            { value: 'light', label: 'Light' },
          ]}
          onValueChange={(next) => {
            setThemePreferenceState(next);
            setThemePreference(next);
          }}
        />
      ),
    },
    {
      id: 'dock-icon',
      section: 'appearance',
      group: 'Theme',
      label: 'Dock icon',
      description: 'The Ship Lite icon shown in your macOS Dock. Changes apply immediately.',
      searchText: 'dock icon app icon macos',
      stacked: true,
      control: (
        <div className="settings-icon-options" role="group" aria-label="Dock icon">
          {APP_ICON_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={`settings-icon-option${appIcon === option.id ? ' is-selected' : ''}`}
              onClick={() => void handleAppIconChange(option.id)}
              disabled={loading || savingAppIcon}
              aria-label={`${option.label} Dock icon`}
              aria-pressed={appIcon === option.id}
            >
              <img
                src={option.src}
                alt=""
                aria-hidden="true"
                className="settings-icon-option-image"
              />
              <span className="settings-icon-option-label">{option.label}</span>
            </button>
          ))}
        </div>
      ),
    },
    {
      id: 'home-header',
      section: 'appearance',
      group: 'Interface',
      label: 'Show home screen header',
      description: 'The Ship Lite logo and greeting at the top of the dashboard.',
      searchText: 'home screen header logo greeting dashboard',
      control: (
        <SettingsSwitch
          checked={dashboardHeaderVisible}
          onChange={handleDashboardHeaderToggle}
          disabled={loading}
          label="Show home screen header"
        />
      ),
    },
    {
      id: 'breadcrumb',
      section: 'appearance',
      group: 'Interface',
      label: 'Show element breadcrumb',
      description: "The selected element's DOM path along the bottom of the preview.",
      searchText: 'element breadcrumb dom path preview',
      control: (
        <SettingsSwitch
          checked={elementBreadcrumbEnabled}
          onChange={handleElementBreadcrumbToggle}
          disabled={loading}
          label="Show element breadcrumb"
        />
      ),
    },
    // The one thing in this app that writes words into a shared repository,
    // so it says exactly what it writes and exactly who reads it.
    {
      id: 'figma-setup',
      section: 'figma',
      group: 'Ship Lite Bridge',
      label: 'Set up once',
      description:
        'In the Figma desktop app, choose Plugins > Development > Import plugin from manifest, and pick manifest.json in the folder this shows. It then works for every Figma account you sign in to, in every workspace.',
      searchText: 'figma plugin bridge import manifest setup design',
      control: <FigmaPluginButton />,
    },
    {
      id: 'figma-use',
      section: 'figma',
      group: 'Ship Lite Bridge',
      label: 'Connect a file',
      description:
        'Open the file in Figma and run Plugins > Development > Ship Lite Bridge. Keep its small window open while your agent works. Cmd+Option+P runs it again next time.',
      searchText: 'figma connect file run plugin agent',
    },
    {
      id: 'figma-files',
      section: 'figma',
      group: 'Ship Lite Bridge',
      label: 'Connected files',
      searchText: 'figma connected files status',
      control: <FigmaConnectedFiles />,
    },
    {
      id: 'person-name',
      section: 'git',
      group: 'Projects',
      label: 'Your name on projects',
      description:
        'Goes on your handoff notes and on commits in new projects, so teammates can tell who did what. Set it on each Mac, even if people share an agent account.',
      searchText: 'name person handoff author git user projects team',
      control: <PersonNameField />,
    },
    {
      id: 'agent-commit-message',
      section: 'git',
      group: 'Commits',
      label: 'Let your agent write the commit message',
      description:
        'When you push, your agent writes the subject and a short paragraph on why you made the change. Never your prompts, your conversation or your terminal. It becomes permanent history that anyone with access to the repository can read.',
      searchText: 'agent commit message push team sharing history',
      control: (
        <SettingsSwitch
          checked={teamSharingEnabled}
          onChange={handleTeamSharingToggle}
          disabled={loading}
          label="Let your agent write the commit message"
        />
      ),
    },
    {
      id: 'terminal-gpu',
      section: 'system',
      group: 'Terminal',
      label: 'GPU acceleration',
      description:
        'Faster, smoother terminals. Turn off if agent output looks garbled or fragmented. Applies to newly opened terminals.',
      searchText: 'terminal gpu acceleration rendering garbled webgl',
      control: (
        <SettingsSwitch
          checked={terminalGpuEnabled}
          onChange={handleTerminalGpuToggle}
          disabled={loading}
          label="Terminal GPU acceleration"
        />
      ),
    },
    {
      id: 'thumbnails',
      section: 'system',
      group: 'Dashboard',
      label: 'Project thumbnails',
      description:
        'Screenshot the preview to show project thumbnails on the dashboard. May need Screen Recording permission in System Settings → Privacy & Security.',
      searchText: 'project thumbnails screenshot screen recording permission',
      control: (
        <SettingsSwitch
          checked={thumbnailsOn}
          onChange={handleThumbnailsToggle}
          disabled={loading}
          label="Project thumbnails"
        />
      ),
    },
    ...(appVersion
      ? [
          {
            id: 'about-version',
            section: 'about' as const,
            group: 'Release',
            label: 'Version',
            description: `Ship Lite ${appVersion}`,
            searchText: `about version build ship lite ${appVersion}`,
            control: (
              <Button
                variant="secondary"
                size="compact"
                onClick={() => void copyVersion(`Ship Lite ${appVersion}`)}
              >
                {versionCopied ? 'Copied' : 'Copy'}
              </Button>
            ),
          },
        ]
      : []),
    {
      id: 'about-changelog',
      section: 'about',
      group: 'Release',
      label: "What's new",
      description: 'Release notes for every version of Ship Lite.',
      searchText: 'changelog release notes whats new updates version history',
      control: (
        <Button variant="secondary" size="compact" onClick={openChangelog}>
          View changelog
        </Button>
      ),
    },
    {
      id: 'about-updates',
      section: 'about',
      group: 'This build',
      label: 'Updates',
      description: 'Off. Ship Lite only changes when you install a new build yourself.',
      searchText: 'updates auto update install build',
    },
  ];

  return (
    <>
      <ModalFrame isOpen={isOpen} onClose={onClose} ariaLabel="Settings" className="settings-modal">
        <SettingsLayout
          sections={sections}
          rows={rows}
          active={activeSection}
          onActiveChange={setActiveSection}
          onClose={onClose}
          pageHeaders={{ about: aboutHeader }}
          navFooter={navFooter}
        />
      </ModalFrame>

      {workspaceSettingsOpen && activeAccount && (
        <AccountSettingsModal
          account={activeAccount}
          isOpen={true}
          onClose={() => setWorkspaceSettingsOpen(false)}
          onUpdated={() => undefined}
          onDeleted={() => setWorkspaceSettingsOpen(false)}
        />
      )}

      {movePrompt && (
        <ModalFrame
          isOpen={true}
          onClose={() => !moving && setMovePrompt(null)}
          title="Move existing projects?"
          className="settings-move-modal"
        >
          <div className="modal-frame-body">
            <p className="settings-move-intro">
              {movePrompt.info.movable.length > 0 ? (
                <>
                  Move{' '}
                  <strong>
                    {movePrompt.info.movable.length} project
                    {movePrompt.info.movable.length === 1 ? '' : 's'}
                  </strong>{' '}
                  from your previous folder into the new one?
                </>
              ) : (
                <>There are no projects that can be moved cleanly into the new folder.</>
              )}
            </p>
            <p className="settings-move-paths">
              <span title={movePrompt.from}>{movePrompt.from}</span>
              <span aria-hidden> → </span>
              <span title={movePrompt.to}>{movePrompt.to}</span>
            </p>
            {movePrompt.info.collisions.length > 0 && (
              <p className="settings-move-note">
                {movePrompt.info.collisions.length} skipped because a folder with the same name
                already exists in the destination.
              </p>
            )}
            {movePrompt.info.open.length > 0 && (
              <p className="settings-move-note">
                {movePrompt.info.open.length} skipped because they're open. Close them first to
                move.
              </p>
            )}
            <div className="settings-move-actions">
              <Button variant="ghost" onClick={() => setMovePrompt(null)} disabled={moving}>
                Not now
              </Button>
              <Button
                variant="primary"
                onClick={() => void handleConfirmMove()}
                disabled={moving || movePrompt.info.movable.length === 0}
              >
                {moving
                  ? 'Moving…'
                  : `Move ${movePrompt.info.movable.length} project${movePrompt.info.movable.length === 1 ? '' : 's'}`}
              </Button>
            </div>
          </div>
        </ModalFrame>
      )}
    </>
  );
}
