/**
 * Whole-app scenarios: the states a reviewer most often needs to *see* and
 * which are otherwise expensive to reach (a fresh machine, an empty account,
 * a wedged setup check).
 */

import type { Scenario } from '../types';
import { projects, readySetupItems } from './base';

const notInstalled = (id: string, friendlyName: string) => ({
  id,
  friendlyName,
  status: 'not_installed' as const,
});

export const appScenarios: Scenario[] = [
  {
    id: 'dashboard',
    requires: '.project-card',
    title: 'Dashboard: the normal case',
    looksRightWhen:
      'Projects render as cards with readable names, consistent spacing, and no placeholder or "undefined" text anywhere.',
    commands: {},
  },
  {
    id: 'home-composer',
    requires: '.home-composer',
    title: 'Home composer: empty',
    looksRightWhen:
      'One rounded box with a plus on the left, a dimmed route chip and send button on the right, and one quiet hint line below. No double borders.',
    commands: {},
    clipSelector: '.home-composer',
  },
  {
    id: 'home-composer-open',
    requires: '.home-composer',
    title: 'Home composer: names an existing project',
    looksRightWhen:
      'The chip reads acme-marketing and the hint says it opens it and hands the task to a new agent.',
    commands: {},
    steps: [{ fill: '.home-composer-input', value: 'fix the pricing table on acme marketing' }],
    clipSelector: '.home-composer',
  },
  {
    id: 'home-composer-new',
    requires: '.home-composer',
    title: 'Home composer: asks for something new',
    looksRightWhen:
      'The chip reads "New · HTML/CSS/JS" and the hint says it creates bakery-website from it.',
    commands: {},
    steps: [{ fill: '.home-composer-input', value: 'build me an html website for a bakery' }],
    clipSelector: '.home-composer',
  },
  {
    id: 'dashboard-cards-collapsed',
    requires: '.dashboard-disclosure',
    title: 'Dashboard: the card stack folded away',
    looksRightWhen:
      'Workspace accounts, Preferences and Tools on this Mac read as three identical summary ' +
      'rows: same height, same padding, each with its chevron pointing down at the same x. ' +
      'No card has a gap below its heading where a body used to be, and the headings are as ' +
      'bright as every other heading on the page.',
    // All three shut, which is the state that shows whether they actually
    // match. Nobody has to scroll to compare them.
    storage: {
      'shipstudio.dashboard.workspaceAccountsExpanded': '0',
      'shipstudio.dashboard.preferencesExpanded': '0',
      'shipstudio.dashboard.machineToolsExpanded': '0',
    },
    commands: {},
  },
  {
    id: 'dashboard-empty',
    // Without this the scenario photographed the three projects from the base
    // fixture: the dashboard reads `get_dashboard_projects`, and only the two
    // commands beside it were being emptied. `requires` now names the CTA, so
    // a fixture that fails to empty the list fails the run instead of quietly
    // certifying a populated grid as the empty state.
    requires: '.empty-state-action',
    title: 'Dashboard: no projects yet',
    looksRightWhen:
      'A deliberate empty state with a clear primary action, not a blank panel or a stuck spinner.',
    commands: {
      get_dashboard_projects: [],
      list_projects: [],
      get_projects: [],
      get_pinned_projects: [],
    },
  },
  {
    id: 'dashboard-many',
    // `.project-card` alone was satisfied by the base fixture's three cards, so
    // this claimed to hold at 24 while photographing 3. Requiring the tenth
    // card means the crowd has to actually be there.
    requires: '.project-card:nth-of-type(10)',
    title: 'Dashboard: a crowded account',
    looksRightWhen:
      'Layout holds at 24 projects: no overflow past the container, no clipped names, scrolling works.',
    commands: {
      get_dashboard_projects: Array.from({ length: 24 }, (_, i) => ({
        name: `project-${String(i + 1).padStart(2, '0')}`,
        path: `/Users/harness/ShipStudio/project-${i + 1}`,
        thumbnail: null,
      })),
      list_projects: Array.from({ length: 24 }, (_, i) => ({
        name: `project-${String(i + 1).padStart(2, '0')}`,
        path: `/Users/harness/ShipStudio/project-${i + 1}`,
        thumbnail: null,
      })),
      get_projects: Array.from({ length: 24 }, (_, i) => ({
        name: `project-${String(i + 1).padStart(2, '0')}`,
        path: `/Users/harness/ShipStudio/project-${i + 1}`,
        thumbnail: null,
      })),
    },
  },
  {
    id: 'dashboard-long-names',
    requires: '.project-card',
    title: 'Dashboard: hostile project names',
    looksRightWhen:
      'Very long and non-Latin names truncate cleanly instead of breaking the card grid.',
    commands: {
      get_dashboard_projects: [
        {
          name: 'a-deliberately-extremely-long-project-name-that-should-truncate-rather-than-overflow',
          path: '/Users/harness/ShipStudio/long',
          thumbnail: null,
        },
        { name: '日本語のプロジェクト名', path: '/Users/harness/ShipStudio/jp', thumbnail: null },
        { name: 'emoji-🚀-project', path: '/Users/harness/ShipStudio/emoji', thumbnail: null },
        ...projects,
      ],
      list_projects: [
        {
          name: 'a-deliberately-extremely-long-project-name-that-should-truncate-rather-than-overflow',
          path: '/Users/harness/ShipStudio/long',
          thumbnail: null,
        },
        { name: '日本語のプロジェクト名', path: '/Users/harness/ShipStudio/jp', thumbnail: null },
        { name: 'emoji-🚀-project', path: '/Users/harness/ShipStudio/emoji', thumbnail: null },
        ...projects,
      ],
    },
  },
  {
    id: 'dashboard-calendar',
    title: 'Dashboard: with the GitHub contributions calendar',
    looksRightWhen:
      'The calendar sits in the dashboard without pushing anything off-screen. Note: it fetches GitHub directly, so under the hermetic capture run it renders its failed/empty state and may differ between runs.',
    commands: { get_calendar_hidden: false },
  },
  {
    id: 'onboarding-fresh',
    title: 'Onboarding: nothing installed',
    looksRightWhen:
      'The agent-led onboarding opens on a fresh machine and every tool reads as not installed.',
    commands: {
      quick_setup_check: { allPresent: false, setupCompleteCached: false },
      get_full_setup_status: {
        allReady: false,
        items: [
          notInstalled('homebrew', 'Homebrew'),
          notInstalled('node', 'Node.js'),
          notInstalled('git', 'Git'),
          notInstalled('gh', 'GitHub CLI'),
          notInstalled('claude', 'Claude Code'),
        ],
        optionalAuths: { githubAuthenticated: false },
        detectedAgents: [],
      },
      get_onboarding_test_mode: { mock: true, forceOnboarding: false },
      get_default_agent_id: null,
    },
  },
  {
    id: 'onboarding-auth-only',
    title: 'Onboarding: installed but signed out',
    looksRightWhen: 'Tools show versions, and only the sign-in steps are outstanding.',
    commands: {
      quick_setup_check: { allPresent: true, setupCompleteCached: false },
      get_full_setup_status: {
        allReady: false,
        items: readySetupItems.map((i) =>
          i.id.endsWith('_auth')
            ? { ...i, status: 'not_authenticated' as const, username: undefined }
            : i
        ),
        optionalAuths: { githubAuthenticated: false },
        detectedAgents: [],
      },
      get_onboarding_test_mode: { mock: true, forceOnboarding: false },
    },
  },
  {
    id: 'workspaces-picker',
    command: 'workspace.switch',
    requires: '.account-pick-card .account-avatar-img',
    title: 'Workspaces: the picker, with a profile picture',
    looksRightWhen:
      "Every tile's icon and name sit on the same line, including the current one " +
      '(its "Current" caption sits below without pushing anything up). The workspace ' +
      'with a picture shows it filling its rounded tile instead of a letter. The ' +
      'footnote under the tiles is centred on the same axis as the title and tiles.',
    commands: {
      list_accounts: [
        {
          id: 'default',
          name: 'Personal',
          color: '#6b7280',
          isDefault: true,
          createdAt: 1_750_000_000_000,
          projectsRoot: null,
        },
        {
          id: 'acme',
          name: 'Acme',
          color: '#ec4899',
          isDefault: false,
          createdAt: 1_750_000_100_000,
          projectsRoot: null,
          avatar:
            'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAACPUlEQVR42g3LoY6AIAAA0Puc+wA/gHTJQHRERyI4RmLMRGKOxBjBxIjM5AjOYGAEZ3JkPuZ8/f38otahCtDdo2tACaNIkZ+RU0hbJD3iG5oOhAtCL4IN/f38jq0bKxjvfryGMeEx0tHPo1OjtqP0I9/G6RhxGdE7wjZ+gbSOVEDunlwDSZhESvxMnCLaEukJ38h0EFwIegls5AusdawCdvfsGljCLFLmZ+YU05ZJz/jGpoPhwtDLYGNfEK0TFYi7F9cgEhaRCj8Lp4S2QnrBNzEdAheBXgGb+IJsnaxA3r28BpmwjFT6WToltZXSS77J6ZC4SPRK2OQXltYtFSx3v1zDkvAS6eLnxalF20X6hW/LdCy4LOhdYFu+YFpnKjB3b67BJGwiNX42ThltjfSGb2Y6DC4GvQY284W1dWsF692v17AmvEa6+nl1atV2lX7l2zodKy4relfY1i+E1oUKwt2HawgJh0iDn4NTQdsgfeBbmI6AS0BvgC18IbYuVhDvPl5DTDhGGv0cnYraRukj3+J0RFwieiNs8Qt76/YK9rvfr2FPeI909/Pu1K7tLv3Ot306dlx29O6w7V84W3dWcN79eQ1nwmekp59Pp05tT+lPvp3TceJyoveE7fxCbl2uIN99voaccI40+zk7lbXN0me+5enIuGT0ZtjyF57WPRU8d/9cw5PwE+nj58epR9tH+odvz3Q8uDzofWB7vlBbVyuod1+voSZcI61+rk5Vbav0lW91OiouFb0Vtvr3D9a3qRBqAlfZAAAAAElFTkSuQmCC',
        },
        {
          id: 'example',
          name: 'Example',
          color: '#10b981',
          isDefault: false,
          createdAt: 1_750_000_200_000,
          projectsRoot: null,
        },
      ],
    },
  },
  {
    id: 'settings-general',
    openSelector: '[aria-label="App settings"]',
    requires: '.settings-modal',
    title: 'Settings: General',
    looksRightWhen:
      'Settings reads as one composed window: a sidebar of sections, a titled page, and grouped ' +
      'rows with the label and its description on the left and the control on the right.',
    commands: {},
  },
  {
    id: 'settings-appearance',
    openSelector: '[aria-label="App settings"]',
    steps: [{ click: '[data-settings-section="appearance"]' }],
    requires: '.settings-modal',
    title: 'Settings: Appearance',
    looksRightWhen:
      'The theme and app icon choices sit in the same grouped-row card as General, with no ' +
      'leftover styling from the old tabbed modal.',
    commands: {},
  },
  {
    id: 'search-palette',
    openSelector: '[aria-label="Search"]',
    requires: '.command-palette',
    title: 'Search: the command palette',
    looksRightWhen:
      'A quiet floating panel: a borderless search field, grouped results with muted section ' +
      'labels, one soft highlighted row, and shortcuts drawn as small keycaps.',
    commands: {},
  },
  {
    id: 'workspace-settings',
    openSelector: '[aria-label="App settings"]',
    steps: [{ click: '.settings-workspace-open' }],
    requires: '.account-modal-frame',
    title: 'Workspace Settings',
    looksRightWhen:
      'Same window language as app Settings: a header with the workspace, grouped rows for ' +
      'identity, Claude, connections and credentials, and a footer whose actions line up.',
    commands: {},
  },
  {
    id: 'splash',
    // Boot never finishes: the setup check stays pending, so the splash holds
    // still long enough to look at. In the app it is usually gone in a blink.
    requires: '.splash .splash-mark',
    title: 'Splash: the boot screen',
    looksRightWhen:
      'The mark sits centred over the drifting brand pattern, with the progress bar beneath it ' +
      'and nothing else on screen.',
    commands: {
      quick_setup_check: () => new Promise(() => undefined),
    },
  },
  {
    id: 'settings-about',
    openSelector: '[aria-label="App settings"]',
    steps: [{ click: '[data-settings-section="about"]' }],
    requires: '.settings-about-hero',
    title: 'Settings: About',
    looksRightWhen:
      'The mark, "Ship Lite" and its version and release date head the page, followed by the ' +
      "Version and What's new rows and the This build card. The sidebar ends in a small " +
      'Changelog link.',
    commands: {},
  },
  {
    id: 'changelog',
    openSelector: '[aria-label="App settings"]',
    steps: [{ click: '.settings-nav-changelog' }],
    requires: '.changelog-modal .changelog-entry',
    title: "What's New: the changelog",
    looksRightWhen:
      'Opens over Settings. Version 1.0.0 with its Installed badge and date on one line, the ' +
      'summary, then the list. No install-this-version links.',
    commands: {},
  },
];
