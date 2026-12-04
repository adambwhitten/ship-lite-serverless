/**
 * Checkpoint and Hand off, one small menu next to the agent tabs. Each opens a
 * new agent tab running the project kit's skill, so a conversation in
 * progress is never interrupted.
 */

import { startAgentWithPrompt } from '../../lib/agentRequests';
import { KIT_PROMPTS } from '../../lib/projectKit';
import { HistoryIcon, SaveIcon, SwitchWorkspaceIcon } from '@/components/icons';
import { Dropdown, DropdownItem } from '../primitives/Dropdown';
import { IconButton } from '../primitives/IconButton';

interface WorkMenuProps {
  className?: string;
}

/** The two items, for menus that already exist (the project's `···` menu). */
export function WorkMenuItems() {
  return (
    <>
      <DropdownItem
        icon={<SaveIcon size={14} />}
        onSelect={() => startAgentWithPrompt(KIT_PROMPTS.checkpoint)}
      >
        Checkpoint
      </DropdownItem>
      <DropdownItem
        icon={<SwitchWorkspaceIcon size={14} />}
        onSelect={() => startAgentWithPrompt(KIT_PROMPTS.handoff)}
      >
        Hand off…
      </DropdownItem>
    </>
  );
}

export function WorkMenu({ className }: WorkMenuProps) {
  return (
    <Dropdown
      portal
      align="right"
      menuClassName="toolbar-dropdown-menu"
      trigger={(p) => (
        <IconButton
          {...p}
          variant="ghost"
          className={className}
          icon={<HistoryIcon size={12} />}
          aria-label="Checkpoint or hand off"
          title="Checkpoint or hand off"
          onClick={(e) => {
            e.stopPropagation();
            p.onClick(e);
          }}
        />
      )}
    >
      <WorkMenuItems />
    </Dropdown>
  );
}
