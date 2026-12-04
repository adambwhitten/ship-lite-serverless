/**
 * Palette entries for the project kit: the Brief, Checkpoint, Hand off, Merge
 * with my agent, and adding the kit to a project that doesn't have it.
 */

import {
  FileTextIcon,
  HistoryIcon,
  PullRequestIcon,
  SaveIcon,
  SwitchWorkspaceIcon,
} from '@/components/icons';
import { useCommands } from './useCommands';
import { useOpenModal } from '../contexts/ModalContext';
import { useOptionalToast } from '../contexts/ToastContext';
import { startAgentWithPrompt } from '../lib/agentRequests';
import { getCurrentBranch } from '../lib/branches';
import { KIT_PROMPTS, getProjectKitStatus, setUpProjectKit } from '../lib/projectKit';
import type { Project } from '../lib/project';

export function useProjectKitCommands(currentProject: Project | null) {
  const openModal = useOpenModal();
  const { showToast } = useOptionalToast();
  const projectPath = currentProject?.path ?? null;

  useCommands(
    () =>
      projectPath
        ? [
            {
              id: 'kit.brief',
              title: 'Brief',
              subtitle: 'Where this project stands',
              icon: <FileTextIcon size={14} />,
              category: 'project',
              when: 'project',
              keywords: ['brief', 'status', 'decisions', 'handoff', 'catch up', 'where are we'],
              run: () => openModal('projectBrief'),
            },
            {
              id: 'kit.checkpoint',
              title: 'Checkpoint',
              subtitle: 'Save where your work stands',
              icon: <SaveIcon size={14} />,
              category: 'project',
              when: 'project',
              keywords: ['checkpoint', 'save my place', 'wrap up', 'handoff notes'],
              run: () => startAgentWithPrompt(KIT_PROMPTS.checkpoint),
            },
            {
              id: 'kit.handoff',
              title: 'Hand off to a teammate',
              icon: <SwitchWorkspaceIcon size={14} />,
              category: 'project',
              when: 'project',
              keywords: ['handoff', 'hand off', 'pass to', 'teammate'],
              run: () => startAgentWithPrompt(KIT_PROMPTS.handoff),
            },
            {
              id: 'kit.mergeToMain',
              title: 'Merge this branch into main with my agent',
              icon: <PullRequestIcon size={14} />,
              category: 'project',
              when: 'project',
              keywords: ['merge', 'main', 'land', 'conflicts', 'pull request'],
              run: async () => {
                const branch = await getCurrentBranch(projectPath);
                if (!branch || branch === 'main') {
                  showToast('Switch to the branch you want to merge first.', 'info');
                  return;
                }
                startAgentWithPrompt(KIT_PROMPTS.mergeToMain(branch));
              },
            },
            {
              id: 'kit.setup',
              title: 'Set up or update project kit',
              subtitle: 'Team rules, docs and skills for this project',
              icon: <HistoryIcon size={14} />,
              category: 'project',
              when: 'project',
              keywords: ['project kit', 'agents.md', 'docs', 'rules', 'team', 'setup', 'skills'],
              run: async () => {
                try {
                  const hadKit = (await getProjectKitStatus(projectPath)).kitVersion !== null;
                  const count = await setUpProjectKit(projectPath);
                  showToast(
                    hadKit
                      ? count > 0
                        ? 'Updated the project kit. Commit the changed files when you are ready.'
                        : 'The project kit is already up to date.'
                      : `Added ${count} project kit file${count === 1 ? '' : 's'}. Your agent is reviewing them.`,
                    'success'
                  );
                } catch (err) {
                  showToast(`Couldn't set up the project kit: ${String(err)}`, 'error');
                }
              },
            },
          ]
        : [],
    [projectPath, openModal, showToast]
  );
}
