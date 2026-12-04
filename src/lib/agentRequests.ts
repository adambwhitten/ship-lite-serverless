/**
 * Asking for a new agent tab that starts with a prompt, from anywhere inside
 * the workspace.
 *
 * The buttons that do this (Brief, Checkpoint, Share with team, Merge with my
 * agent) sit deep in panels and modals, far from the terminal state in App.
 * An event keeps them from threading `addTerminalTab` through every layer.
 * A new tab, never the current one, so a conversation in progress is never
 * interrupted.
 */

export const START_AGENT_EVENT = 'shiplite:start-agent';

export interface StartAgentDetail {
  prompt: string;
}

/** Open a new agent tab in the current project, starting with `prompt`. */
export function startAgentWithPrompt(prompt: string): void {
  window.dispatchEvent(
    new CustomEvent<StartAgentDetail>(START_AGENT_EVENT, { detail: { prompt } })
  );
}
