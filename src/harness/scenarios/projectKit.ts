/**
 * Project kit scenarios: the Brief popup reading a project's committed docs.
 */

import type { Scenario } from '../types';
import { workspaceCommands, WORKSPACE_PROJECT } from './workspace';

const BRIEF = {
  hasDocs: true,
  setup: {
    started: 'Started 2026-10-29 by Adam.',
    client: 'Acme',
    summary:
      'A Slack agent that answers questions about our client projects and drafts weekly status updates.',
    people: 'Adam, Emily',
    githubOwner: 'acme-agency',
    links: [['Design (Figma)', 'https://figma.com/design/abc']],
  },
  currentState:
    '# Current state\n\nLast updated 2026-10-29.\n\n## Live\n\nStaging at the Vercel preview link. The new homepage and About page are merged.\n\n## In progress\n\nFooter rebuild and the events listing.',
  decisions: [
    { title: 'D-004: Footer keeps the newsletter signup on one line', status: 'Approved' },
    { title: 'D-003: Events come from Sanity, not a spreadsheet', status: 'Approved' },
    { title: 'D-002: Use one Sanity dataset for now', status: 'Proposed' },
  ],
  handoffs: [
    { person: 'adam', summary: 'Footer rebuild, mobile spacing next', updated: '2 hours ago' },
    { person: 'emily', summary: 'Events listing page', updated: '3 days ago' },
  ],
};

export const projectKitScenarios: Scenario[] = [
  {
    id: 'kit-brief',
    command: 'kit.brief',
    requires: '.project-brief-row',
    title: 'Brief: where the project stands',
    looksRightWhen:
      'A simple popup with the current state, recent decisions with their status, one handoff line per person with how old it is, and open pull requests. One "Brief me" button. Nothing invented beyond what the docs say.',
    project: WORKSPACE_PROJECT,
    commands: {
      ...workspaceCommands,
      read_project_brief: BRIEF,
      list_pull_requests: [
        {
          number: 42,
          title: 'Rebuild the footer',
          head_ref: 'adam/footer',
          base_ref: 'main',
          author: 'adambwhitten',
          state: 'OPEN',
          mergeable: true,
          is_draft: false,
          url: 'https://github.com/example/repo/pull/42',
          created_at: '2026-10-28T12:00:00Z',
        },
      ],
      get_element_breadcrumb_enabled: false,
      list_project_context: [],
    },
  },
];
