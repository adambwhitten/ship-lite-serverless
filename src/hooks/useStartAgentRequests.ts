import { useEffect } from 'react';
import { START_AGENT_EVENT, type StartAgentDetail } from '../lib/agentRequests';
import type { ToastType } from './useToasts';
import { HANDOFF_NO_ROOM_MESSAGE } from './useWorkflowHandoff';

interface Terminals {
  terminalTabs: unknown[];
  maxTerminalTabs: number;
  addTerminalTab: (
    agentId?: string,
    options?: { initialPrompt?: string; projectPath?: string }
  ) => void;
}

/** Answer `startAgentWithPrompt` requests for the open project. */
export function useStartAgentRequests(
  projectPath: string | null,
  { terminalTabs, maxTerminalTabs, addTerminalTab }: Terminals,
  showToast: (message: string, type?: ToastType) => void
): void {
  const tabCount = terminalTabs.length;
  useEffect(() => {
    if (!projectPath) return;
    const onRequest = (event: Event) => {
      const { prompt } = (event as CustomEvent<StartAgentDetail>).detail;
      if (maxTerminalTabs > 0 && tabCount >= maxTerminalTabs) {
        showToast(HANDOFF_NO_ROOM_MESSAGE, 'error');
        return;
      }
      addTerminalTab(undefined, { initialPrompt: prompt, projectPath });
    };
    window.addEventListener(START_AGENT_EVENT, onRequest);
    return () => window.removeEventListener(START_AGENT_EVENT, onRequest);
  }, [projectPath, tabCount, maxTerminalTabs, addTerminalTab, showToast]);
}
