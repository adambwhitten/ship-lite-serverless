/**
 * Changelog: Ship Lite's own release notes ("What's New").
 *
 * Ship Lite's history starts at 1.0.0 (Oct 13, 2026), the first release of
 * this personal build. Ship Studio's earlier notes are not carried over, and
 * there is no "install this version" link: Ship Lite is installed from source
 * with scripts/install-app.sh, so an older entry is something to read, not
 * something to download.
 *
 * Add an entry here with each `install-app.sh` release worth noting.
 *
 * @module components/dashboard/Changelog
 */

import { useEffect, useState } from 'react';
import { getVersion } from '@tauri-apps/api/app';

export interface ChangelogEntry {
  version: string;
  /** Release date, ISO `YYYY-MM-DD`. */
  date: string;
  /** One-line summary shown under the version. */
  summary?: string;
  items: string[];
}

/** Newest first. */
export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '1.5.2',
    date: '2026-11-13',
    summary: 'Make and tidy up Lite Bots from your phone.',
    items: [
      'Make a new Lite Bot from your phone: pick a face, a name, when it runs and what to do.',
      "A bot's page on your phone lists its chats and runs together, and you can delete any of them, or the whole bot.",
      'Chats and runs you delete on your phone disappear from your Mac right away.',
    ],
  },
  {
    version: '1.5.1',
    date: '2026-11-13',
    summary: 'Send files to your Lite Bots.',
    items: [
      'Attach photos and files when you message a Lite Bot: use the + button, drop them on the conversation, or paste an image.',
      'The waving flag shows again for chats that are working, with newer versions of Claude Code.',
    ],
  },
  {
    version: '1.5.0',
    date: '2026-11-13',
    summary: 'Lite Bots, a cleaner look, and photos from your phone.',
    items: [
      'Lite Bots: helpers that work for you on your server, with your Mac on or off. Each one runs when you ask or on a schedule, always asks before spending, using passwords, deleting or going live, and posts what it found to your Inbox. Switch between Projects and Lite Bots at the top of the sidebar.',
      'Bigger, clearer text and controls across the app. Settings, Workspace Settings and the sidebar have roomier rows and match each other.',
      'Buttons have one soft look everywhere, with no outlines.',
      'A chat that is working shows the Ship Lite flag, waving.',
      'Photos and files you attach on your phone reach the chat on your Mac, ready for Claude to read.',
      'Your phone now shows whether each chat is working, waiting for you or done, the same as your Mac.',
      'Chat names on your phone no longer start with a spinner symbol.',
      'In Workspace Settings, all ten colours fit again, and the name field is full height.',
    ],
  },
  {
    version: '1.4.1',
    date: '2026-11-11',
    summary: 'Chats have the same names on your phone as on your Mac.',
    items: [
      "Chats are named after what they're about right now, on your Mac and your phone. When a chat moves on to something new, its name follows.",
      'A name you give a chat shows on your phone right away, and stays until the chat moves on to a new topic.',
    ],
  },
  {
    version: '1.4.0',
    date: '2026-11-08',
    summary: 'Pick up your Claude chats on your phone.',
    items: [
      'Your Claude Code chats show up in the Ship Lite phone app. Read along and reply from your phone, and your reply is typed into the same chat on your Mac.',
      "If your Mac is asleep, your server carries on the same chat with the same files. When you're back, the chat and its changes come back to your Mac and continue where the phone left off.",
      'New Cloud settings: see your server, connect workspaces, and get a code to pair your phone.',
      "Every project in your projects folder is sent to your server on its own, including ones that aren't on GitHub. Very large files stay on your Mac.",
      'In the phone preview, taps reach the simulator again.',
      'Ship Lite is called Ship Lite everywhere on your Mac, including in Force Quit and Activity Monitor.',
    ],
  },
  {
    version: '1.3.0',
    date: '2026-11-07',
    summary: 'Ship Lite no longer shares anything with Ship Studio.',
    items: [
      "Ship Lite keeps its workspaces, sign-ins, settings and each project's private folder under its own names. Your existing data is copied over once on first launch, so both apps can be installed without changing each other's projects, workspaces or agent tools.",
      'Some workspaces may ask you to sign in to Claude again once, after the move.',
    ],
  },
  {
    version: '1.2.2',
    date: '2026-11-07',
    summary: 'A quicker, quieter Figma plugin.',
    items: [
      'The Figma plugin shows the Ship Lite logo, and can shrink to a small dot that shows whether it is connected.',
      'The plugin connects almost instantly, and reconnects within a second or two after Ship Lite restarts.',
      'Figma links that point at an empty divider page now list the pages that have content.',
    ],
  },
  {
    version: '1.2.1',
    date: '2026-11-07',
    summary: "Ship Lite's tools now reach agents in every workspace.",
    items: [
      "Agents in workspaces other than Personal now get Ship Lite's preview and Figma tools. Before, they were only set up for Personal.",
      'The Figma plugin now uses an address Figma accepts, so importing it no longer shows a manifest error.',
      "Agents look for the Figma tools before saying they can't reach Figma.",
    ],
  },
  {
    version: '1.2.0',
    date: '2026-11-07',
    summary: 'Figma for every account, and a contribution graph that counts private work.',
    items: [
      'Your agent can now design in Figma: create and edit frames, components, text and styles, see its own work, and read designs to build from. It works through a small Ship Lite plugin in the Figma desktop app, with whichever Figma account has the file open, in every workspace. Set it up once in Settings > Figma.',
      "The contribution graph now counts work in private repositories. If a GitHub login can't see private work, a note under the graph says so and gives you the fix.",
      'Signing in to GitHub now asks for the access the contribution graph needs.',
    ],
  },
  {
    version: '1.1.1',
    date: '2026-10-29',
    summary: 'Fewer approval prompts, and agents know this is Ship Lite.',
    items: [
      'The project kit only asks before Sanity commands that actually change content, once per command, instead of before every edit in a batch.',
      "Set up or update project kit brings an existing project's kit up to date without starting a new review.",
      'The skills and preview tools Ship Lite gives your agent now carry the Ship Lite name.',
    ],
  },
  {
    version: '1.1.0',
    date: '2026-10-29',
    summary: 'Every project starts with the team setup built in.',
    items: [
      'New projects come with shared team rules, project docs and skills, so every agent and teammate works from the same picture, in any editor.',
      "The New Project form asks for your name, which GitHub the project belongs to, and what it is about. What you are building becomes the agent's first message.",
      'A project keeps its own GitHub account, even when you open it from another workspace.',
      'A new Brief in the sidebar shows where a project stands, how it was set up, and who is on it.',
      'Checkpoint and Hand off next to your agents, Share with team on meetings, and Merge with my agent on pull requests.',
      'Set up project kit adds all of this to an existing project without overwriting anything.',
      'Your name on projects in Settings, and a New Project button in the sidebar.',
    ],
  },
  {
    version: '1.0.3',
    date: '2026-10-23',
    summary: 'The bigger app icon, everywhere.',
    items: [
      'The bigger logo now also shows in the Dock while Ship Lite is open, for the brand, dark and light icon styles.',
    ],
  },
  {
    version: '1.0.2',
    date: '2026-10-23',
    summary: 'Plugin pages open in your browser, and a bolder app icon.',
    items: [
      'Open Sanity (and any plugin that opens a page) now opens in your browser, instead of covering the whole app with no way back.',
      'The logo on the app icon is bigger, so it sits better next to your other apps in the Dock.',
    ],
  },
  {
    version: '1.0.1',
    date: '2026-10-13',
    summary: 'A chat box on the home screen, and fixes for the agent window.',
    items: [
      'The agent window no longer scrambles its text when you resize it, hide the sidebar, or come back from another project.',
      'Click anywhere in what you are typing to the agent to put the cursor there, instead of arrowing back to it.',
      'The search box on the home screen is now a chat box. Describe something to build and it starts a new project, or name a project to pick up where you left off.',
    ],
  },
  {
    version: '1.0.0',
    date: '2026-10-13',
    summary: 'The first release of Ship Lite.',
    items: [
      'Private by default. Nothing about how you use the app is sent anywhere, and it never updates itself.',
      'Plugins that come inside a project never run on their own. You allow them first, in the Plugin Manager.',
      'Easier on your battery. Ship Lite does much less in the background, especially while you are using another app.',
      'A cleaner, Mac-native look, with light and dark modes.',
      'Each workspace can have its own Claude login and a profile picture. You get a heads-up before a login expires.',
      'Your main workspace is yours to name. Call it your business, your agency, or anything else, and give it its own colour or picture.',
      'Context: keep meeting notes, emails, screenshots and documents with a project so your agent can use them. They are never added to your code.',
      'A simpler workspace. Switch between Preview, Code, Git and Terminal from the top of the right side.',
      'Hide the right side with the button at its top right, or Command-Backslash, and the agent gets the whole window.',
      'A redesigned Settings window with search, plus a refreshed search bar and pop-ups.',
      'An About page in Settings, with a link to this changelog.',
      'A new logo, splash screen and checkered-flag pattern.',
    ],
  },
];

/** The changelog entry for a version, if it has one. */
export function changelogEntryFor(version: string | null): ChangelogEntry | undefined {
  return version ? CHANGELOG.find((e) => e.version === version) : undefined;
}

/** "October 13, 2026" from an ISO date, read as a calendar day (no timezone shift). */
export function formatReleaseDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

interface ChangelogProps {
  className?: string;
}

export function Changelog({ className = '' }: ChangelogProps) {
  const [currentVersion, setCurrentVersion] = useState<string | null>(null);

  useEffect(() => {
    void getVersion()
      .then(setCurrentVersion)
      .catch(() => setCurrentVersion(null));
  }, []);

  return (
    <div className={`changelog ${className}`}>
      {CHANGELOG.map((entry) => (
        <section key={entry.version} className="changelog-entry">
          <header className="changelog-entry-header">
            <span className="changelog-version">Version {entry.version}</span>
            {currentVersion === entry.version && (
              <span className="changelog-current-badge">Installed</span>
            )}
            <time className="changelog-date" dateTime={entry.date}>
              {formatReleaseDate(entry.date)}
            </time>
          </header>
          {entry.summary && <p className="changelog-summary">{entry.summary}</p>}
          <ul className="changelog-items">
            {entry.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
