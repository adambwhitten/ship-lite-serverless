/**
 * PaneMenu — the right pane's `···` menu. Everything that used to be a
 * toolbar icon but isn't used minute-to-minute lives here, grouped by what it
 * acts on: the view, tools, and the project.
 *
 * @module components/workspace/PaneMenu
 */

import { openUrl } from '@tauri-apps/plugin-opener';
import {
  CheckIcon,
  CollaboratorsIcon,
  PasteIcon,
  ElementsIcon,
  ExternalLinkIcon,
  FolderOpenIcon,
  ImageIcon,
  PlugIcon,
  PuzzleIcon,
  VariablesIcon,
  ZapIcon,
} from '@/components/icons';
import { DropdownDivider, DropdownItem } from '../primitives/Dropdown';
import { useModal } from '../../contexts/ModalContext';
import { openInFinder } from '../../lib/ide';

interface PaneMenuProps {
  projectPath: string;
  devServerUrl?: string;
  elementTreeAvailable: boolean;
  elementTreeVisible: boolean;
  onToggleElementTree: () => void;
  variablesAvailable: boolean;
  variablesVisible: boolean;
  onToggleVariables: () => void;
  teamOpen: boolean;
  onToggleTeam: () => void;
  onOpenAssets: () => void;
  onOpenContext: () => void;
  onOpenSkills: () => void;
  onOpenMcp: () => void;
}

function Checked({ on }: { on: boolean }) {
  return on ? <CheckIcon size={12} className="pane-menu-check" /> : null;
}

export function PaneMenu({
  projectPath,
  devServerUrl,
  elementTreeAvailable,
  elementTreeVisible,
  onToggleElementTree,
  variablesAvailable,
  variablesVisible,
  onToggleVariables,
  teamOpen,
  onToggleTeam,
  onOpenAssets,
  onOpenContext,
  onOpenSkills,
  onOpenMcp,
}: PaneMenuProps) {
  const pluginManager = useModal('pluginManager');
  return (
    <>
      <DropdownItem
        icon={<ElementsIcon size={14} />}
        onSelect={onToggleElementTree}
        disabled={!elementTreeAvailable}
      >
        Elements <Checked on={elementTreeVisible} />
      </DropdownItem>
      {variablesAvailable && (
        <DropdownItem icon={<VariablesIcon size={14} />} onSelect={onToggleVariables}>
          Variables <Checked on={variablesVisible} />
        </DropdownItem>
      )}
      <DropdownItem icon={<CollaboratorsIcon size={14} />} onSelect={onToggleTeam}>
        Team &amp; comments <Checked on={teamOpen} />
      </DropdownItem>
      <DropdownDivider />
      <DropdownItem icon={<PasteIcon size={14} />} onSelect={onOpenContext}>
        Context…
      </DropdownItem>
      <DropdownItem icon={<ImageIcon size={14} />} onSelect={onOpenAssets}>
        Assets…
      </DropdownItem>
      <DropdownItem icon={<PuzzleIcon size={14} />} onSelect={pluginManager.open}>
        Plugins…
      </DropdownItem>
      <DropdownItem icon={<ZapIcon size={14} />} onSelect={onOpenSkills}>
        Skills…
      </DropdownItem>
      <DropdownItem icon={<PlugIcon size={14} />} onSelect={onOpenMcp}>
        MCP servers…
      </DropdownItem>
      <DropdownDivider />
      <DropdownItem
        icon={<FolderOpenIcon size={14} />}
        onSelect={() => void openInFinder(projectPath)}
      >
        Open in Finder
      </DropdownItem>
      {devServerUrl && (
        <DropdownItem
          icon={<ExternalLinkIcon size={14} />}
          onSelect={() => void openUrl(devServerUrl)}
        >
          Open in browser
        </DropdownItem>
      )}
    </>
  );
}
