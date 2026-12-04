/**
 * RightPaneHeader — the right column's header: a quiet segmented switcher
 * (Preview · Code · Git · Terminal) on the left, `···` / expand / focus on the
 * right. Replaces the old full-width toolbar row and mode tabs.
 *
 * @module components/workspace/RightPaneHeader
 */

import type { ReactNode } from 'react';
import { CompactIcon, ExpandIcon, MoreHorizontalIcon, SidebarIcon } from '@/components/icons';
import { Dropdown } from '../primitives/Dropdown';
import { IconButton } from '../primitives/IconButton';
import { kbd } from '../../lib/shortcuts';
import { ColumnHeader } from './ColumnHeader';
import type { WorkspaceTab } from './workspaceViewState';

export type PaneSegment = 'preview' | 'code' | 'git' | 'terminal';

export function segmentOf(tab: WorkspaceTab): PaneSegment {
  return tab === 'branches' || tab === 'prs' ? 'git' : tab;
}

interface RightPaneHeaderProps {
  active: PaneSegment;
  showPreview: boolean;
  onSelect: (segment: PaneSegment) => void;
  /** `···` menu content (DropdownItem / DropdownDivider). */
  menu?: ReactNode;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onToggleFocus: () => void;
}

const SEGMENTS: { id: PaneSegment; label: string }[] = [
  { id: 'preview', label: 'Preview' },
  { id: 'code', label: 'Code' },
  { id: 'git', label: 'Git' },
  { id: 'terminal', label: 'Terminal' },
];

export function RightPaneHeader({
  active,
  showPreview,
  onSelect,
  menu,
  isExpanded,
  onToggleExpand,
  onToggleFocus,
}: RightPaneHeaderProps) {
  const segments = SEGMENTS.filter((s) => s.id !== 'preview' || showPreview);
  return (
    <ColumnHeader
      className="right-pane-header"
      actions={
        <>
          {menu && (
            <Dropdown
              align="right"
              portal
              menuClassName="right-pane-menu"
              trigger={(p) => (
                <IconButton
                  {...p}
                  variant="ghost"
                  size="compact"
                  icon={<MoreHorizontalIcon size={14} />}
                  aria-label="More"
                  title="More"
                />
              )}
            >
              {menu}
            </Dropdown>
          )}
          <IconButton
            variant="ghost"
            size="compact"
            className="column-header__expand"
            icon={isExpanded ? <CompactIcon size={13} /> : <ExpandIcon size={13} />}
            onClick={onToggleExpand}
            aria-pressed={isExpanded}
            aria-label={isExpanded ? 'Show the agent' : 'Expand this pane'}
            title={isExpanded ? 'Show the agent (Esc)' : 'Expand this pane'}
          />
          <IconButton
            variant="ghost"
            size="compact"
            className="column-header__focus"
            icon={<SidebarIcon size={14} />}
            onClick={onToggleFocus}
            aria-label="Hide this pane"
            title={`Focus — agent only (${kbd('mod', '\\')})`}
          />
        </>
      }
    >
      <div className="pane-segments" role="tablist" aria-label="Right pane">
        {segments.map((segment) => (
          <button
            key={segment.id}
            type="button"
            role="tab"
            aria-selected={active === segment.id}
            className={`pane-segment${active === segment.id ? ' is-active' : ''}`}
            onClick={() => onSelect(segment.id)}
          >
            {segment.label}
          </button>
        ))}
      </div>
    </ColumnHeader>
  );
}
