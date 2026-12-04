/**
 * ProjectTableView — the dashboard's project list: one quiet row per project
 * (thumbnail tile, name, branch · changes · last opened, actions), styled like
 * the workspace account rows. Selection checkboxes appear on hover.
 *
 * @module components/ProjectTableView
 */

import type { DashboardProject } from '../../lib/project';
import { BranchIcon } from '@/components/icons';
import { ProjectCardMenu } from './ProjectCardMenu';

interface ProjectTableViewProps<TProject extends DashboardProject> {
  projects: TProject[];
  selectedProjectPaths: ReadonlySet<string>;
  allVisibleSelected: boolean;
  someVisibleSelected: boolean;

  onSelectAllVisible: (selected: boolean) => void;
  onToggleProjectSelection: (projectPath: string) => void;
  onSelectProject: (project: TProject) => void;
  onOpenProjectSettings: (project: DashboardProject) => void;
  onDeleteProject: (project: DashboardProject) => void;
  onRenameProject: (project: DashboardProject) => void;
  onToggleMainBranchWarning: (projectPath: string, hidden: boolean) => void;
  onOpenMoveModal: (project: DashboardProject) => void;
  onOpenMoveWorkspaceModal: (project: DashboardProject) => void;
  onExportAsTemplate: (projectPath: string) => void;
  onUploadThumbnail: (project: DashboardProject) => void;
  onRemoveProject: (project: DashboardProject) => void;

  pinnedSet?: ReadonlySet<string>;
  onTogglePin?: (projectPath: string, pinned: boolean) => void | Promise<void>;
}

function formatLastOpened(timestamp: number | null): string {
  if (!timestamp) return 'Never opened';

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: new Date(timestamp).getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  }).format(new Date(timestamp));
}

function projectInitials(name: string): string {
  const parts = name.split(/[\s\-_]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '·';
}

function formatChanges(count: number | null): string {
  if (count === null) return 'Unknown';
  if (count === 0) return 'Clean';
  return `${count} uncommitted`;
}

/**
 * Renders projects in list/table form with row selection and existing project actions.
 * @param props - Projects, selection state, and dashboard action callbacks.
 */
export function ProjectTableView<TProject extends DashboardProject>({
  projects,
  selectedProjectPaths,
  onToggleProjectSelection,
  onSelectProject,
  onOpenProjectSettings,
  onDeleteProject,
  onRenameProject,
  onToggleMainBranchWarning,
  onOpenMoveModal,
  onOpenMoveWorkspaceModal,
  onExportAsTemplate,
  onUploadThumbnail,
  onRemoveProject,
  pinnedSet,
  onTogglePin,
}: ProjectTableViewProps<TProject>) {
  return (
    <div
      className={`project-rows ${selectedProjectPaths.size > 0 ? 'has-selection' : ''}`}
      role="list"
      aria-label="Projects"
    >
      {projects.map((project) => {
        const isSelected = selectedProjectPaths.has(project.path);
        const hideMainBranchWarning = project.hide_main_branch_warning === true;
        const thumbnail = (project as { thumbnailData?: string | null }).thumbnailData ?? null;
        const changes = project.uncommitted_count ?? 0;

        return (
          <div
            key={project.path}
            className={`project-row ${isSelected ? 'is-selected' : ''}`}
            role="listitem"
          >
            <label className="project-row-select" aria-label={`Select ${project.name}`}>
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => onToggleProjectSelection(project.path)}
              />
            </label>

            <button
              type="button"
              className="project-row-open"
              onClick={() => onSelectProject(project)}
              title={`Open ${project.name}`}
            >
              <span className="project-row-tile" aria-hidden="true">
                {thumbnail ? <img src={thumbnail} alt="" /> : projectInitials(project.name)}
              </span>
              <span className="project-row-main">
                <span className="project-row-name">
                  {project.name}
                  {project.workspace_subpath && (
                    <span className="project-row-subpath"> · {project.workspace_subpath}</span>
                  )}
                </span>
                <span className="project-row-meta">
                  {project.git_branch && (
                    <span className="project-row-branch">
                      <BranchIcon size={11} />
                      {project.git_branch}
                    </span>
                  )}
                  {changes > 0 && (
                    <span className="project-row-changes">{formatChanges(changes)}</span>
                  )}
                  <span>{formatLastOpened(project.last_opened)}</span>
                </span>
              </span>
            </button>

            <div className="project-row-actions">
              <ProjectCardMenu
                onOpenSettings={() => onOpenProjectSettings(project)}
                hideMainBranchWarning={hideMainBranchWarning}
                onToggleMainBranchWarning={(hidden) =>
                  onToggleMainBranchWarning(project.path, hidden)
                }
                onRename={project.is_external ? undefined : () => onRenameProject(project)}
                onMoveToFolder={() => onOpenMoveModal(project)}
                onMoveToWorkspace={() => onOpenMoveWorkspaceModal(project)}
                onExportAsTemplate={() => onExportAsTemplate(project.path)}
                onUploadThumbnail={() => onUploadThumbnail(project)}
                onDelete={() => onDeleteProject(project)}
                isExternal={project.is_external}
                onRemove={() => onRemoveProject(project)}
                isPinned={pinnedSet?.has(project.path) ?? false}
                onTogglePin={
                  onTogglePin ? (pinned) => onTogglePin(project.path, pinned) : undefined
                }
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
