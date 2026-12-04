/**
 * Routes what the user types into the home composer, with plain rules (no AI):
 *
 * - A project's name in the text → open that project. If anything is left
 *   besides filler ("continue working on", "open"...), it also becomes the
 *   prompt for a new agent tab there.
 * - Anything else → a new project. The template comes from keywords
 *   ("html", "astro", "shopify"...), else the user's default; the name from
 *   "called X", else the text's main words ("bakery-website").
 *
 * Names match on whole words, ignoring case and separators, so "ship lite",
 * "shiplite" and "ship-lite" all find `ship-lite`.
 */

export interface IntentProject {
  name: string;
  path: string;
  last_opened: number | null;
}

export type HomeRoute =
  | { kind: 'open'; project: IntentProject; prompt: string | null }
  | { kind: 'create'; templateId: string; name: string; prompt: string };

const tokens = (text: string) =>
  text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** Words that ask for something new. */
const CREATE_WORDS = new Set(['new', 'create', 'build', 'make', 'start', 'scaffold', 'spin']);

/** Words around a project name that aren't a task ("let's continue working on X"). */
const FILLER = new Set(
  (
    'open continue continuing keep working work on go to resume back the project let lets s us ' +
    'jump into pick up where i left off get with please now again'
  ).split(' ')
);

/** Keyword → template id, first match wins. */
const TEMPLATE_KEYWORDS: [string[], string][] = [
  [['flutter'], 'flutter-mobile'],
  [['native'], 'react-native-mobile'],
  [['shopify'], 'shopify-theme'],
  [['astro'], 'astro-basic'],
  [['svelte', 'sveltekit'], 'sveltekit-basic'],
  [['next', 'nextjs', 'react'], 'nextjs-basic'],
  [['html', 'static', 'plain', 'vanilla'], 'html-basic'],
  [['mobile', 'ios', 'iphone', 'android', 'expo'], 'expo-mobile'],
];
const TEMPLATE_WORDS = new Set(TEMPLATE_KEYWORDS.flatMap(([words]) => words));

/** What the thing is; goes last in a generated name. */
const KIND_WORDS = new Set([
  'website',
  'site',
  'app',
  'store',
  'shop',
  'page',
  'portfolio',
  'blog',
  'landing',
  'theme',
]);

const STOPWORDS = new Set(
  (
    'i me my we our you your a an the for of to and with that this is it its please want would ' +
    'like need can could should will me us set up simple basic quick using use in on some me ' +
    'called named about js css tailwind one just really nice cool modern clean me hey hi ' +
    'project projects build make create start new scaffold spin let lets s'
  ).split(' ')
);

function matchProject(
  words: string[],
  projects: IntentProject[]
): { project: IntentProject; from: number; to: number } | null {
  const wantsNew = words.some((w) => CREATE_WORDS.has(w));
  let best: { project: IntentProject; from: number; to: number; size: number } | null = null;
  for (const project of projects) {
    const nameWords = tokens(project.name);
    const joined = nameWords.join('');
    if (!joined) continue;
    // A generic name ("site", "a-site", "my-app") can't beat a request for
    // something new: "build me a site" means a new one.
    const generic =
      (nameWords.length === 1 && joined.length <= 4) ||
      nameWords.every((w) => STOPWORDS.has(w) || KIND_WORDS.has(w) || TEMPLATE_WORDS.has(w));
    if (wantsNew && generic) continue;
    for (let from = 0; from < words.length; from++) {
      let acc = '';
      for (let to = from; to < words.length && acc.length < joined.length; to++) {
        acc += words[to];
        if (acc !== joined) continue;
        const newer = (project.last_opened ?? 0) > (best?.project.last_opened ?? 0);
        if (!best || joined.length > best.size || (joined.length === best.size && newer)) {
          best = { project, from, to, size: joined.length };
        }
      }
    }
  }
  return best;
}

/** Template id the text asks for, or `defaultId`. */
export function templateForText(text: string, defaultId: string, available?: string[]): string {
  const words = new Set(tokens(text));
  for (const [keys, id] of TEMPLATE_KEYWORDS) {
    if (keys.some((k) => words.has(k)) && (!available || available.includes(id))) return id;
  }
  return defaultId;
}

/** Project name the text asks for: "called X", else its main words. */
export function nameForText(text: string): string {
  const called =
    /\b(?:called|named)\s+["'“]?([a-z0-9][a-z0-9 _-]*?)["'”]?\s*(?:$|[.,!?]|\s(?:with|that|which|for|using|in|on|and)\b)/i.exec(
      text
    );
  if (called) return tokens(called[1]).slice(0, 4).join('-');
  const words = tokens(text).filter((w) => !STOPWORDS.has(w) && !TEMPLATE_WORDS.has(w));
  const subject = words.filter((w) => !KIND_WORDS.has(w)).slice(0, 2);
  const kind = words.find((w) => KIND_WORDS.has(w));
  const name = [...subject, ...(kind ? [kind] : [])].join('-');
  return name || 'new-project';
}

/** What Enter does for `text`; null when there's nothing to do. */
export function routeHomeIntent(
  text: string,
  projects: IntentProject[],
  defaultTemplateId: string,
  availableTemplateIds?: string[]
): HomeRoute | null {
  const trimmed = text.trim();
  const words = tokens(trimmed);
  if (words.length === 0) return null;

  const match = matchProject(words, projects);
  if (match) {
    const rest = words.filter((w, i) => (i < match.from || i > match.to) && !FILLER.has(w));
    return { kind: 'open', project: match.project, prompt: rest.length ? trimmed : null };
  }
  return {
    kind: 'create',
    templateId: templateForText(trimmed, defaultTemplateId, availableTemplateIds),
    name: nameForText(trimmed),
    prompt: trimmed,
  };
}
