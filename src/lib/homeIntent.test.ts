import { describe, expect, it } from 'vitest';
import { nameForText, routeHomeIntent, templateForText, type IntentProject } from './homeIntent';

const project = (name: string, last_opened: number | null = null): IntentProject => ({
  name,
  path: `/Users/me/ShipStudio/${name}`,
  last_opened,
});

const PROJECTS = [
  project('ship-lite', 300),
  project('a-site', 100),
  project('bakery-v2', 50),
  project('site', 10),
];

const route = (text: string) => routeHomeIntent(text, PROJECTS, 'nextjs-basic');

describe('routeHomeIntent: existing projects', () => {
  it('opens a project named in the text, with no prompt when there is no task', () => {
    for (const text of [
      'continue working on ship lite',
      "let's continue working on shiplite",
      'open ship-lite',
    ]) {
      expect(route(text)).toEqual({ kind: 'open', project: PROJECTS[0], prompt: null });
    }
  });

  it('passes the whole text on as a prompt when there is a task', () => {
    expect(route('fix the nav in ship lite')).toEqual({
      kind: 'open',
      project: PROJECTS[0],
      prompt: 'fix the nav in ship lite',
    });
  });

  it('matches whole words only', () => {
    expect(route('build me a landing page')?.kind).toBe('create');
    expect(route('a')?.kind).toBe('create');
  });

  it('keeps a short generic name from beating a request for something new', () => {
    expect(route('build me a site')?.kind).toBe('create');
    expect(route('fix the footer on site')).toMatchObject({ kind: 'open', project: PROJECTS[3] });
  });

  it('prefers the longest name, then the most recently opened', () => {
    const projects = [project('shop', 1), project('shop-v2', 2), project('Shop V2', 9)];
    expect(routeHomeIntent('open shop v2', projects, 'x')).toMatchObject({
      kind: 'open',
      project: projects[2],
    });
  });
});

describe('routeHomeIntent: new projects', () => {
  it('picks the template and name from the text', () => {
    expect(route('build me an html website for a bakery')).toEqual({
      kind: 'create',
      templateId: 'html-basic',
      name: 'bakery-website',
      prompt: 'build me an html website for a bakery',
    });
    expect(route('make a shopify store called glow')).toMatchObject({
      templateId: 'shopify-theme',
      name: 'glow',
    });
  });

  it('falls back to the default template', () => {
    expect(route('a portfolio for my photography')).toMatchObject({
      kind: 'create',
      templateId: 'nextjs-basic',
    });
  });

  it('returns nothing for empty text', () => {
    expect(route('   ')).toBeNull();
  });
});

describe('templateForText', () => {
  it('maps keywords, skipping templates that do not exist', () => {
    expect(templateForText('an astro blog', 'd')).toBe('astro-basic');
    expect(templateForText('a react native app', 'd')).toBe('react-native-mobile');
    expect(templateForText('an iphone app', 'd')).toBe('expo-mobile');
    expect(templateForText('an astro blog', 'd', ['d'])).toBe('d');
  });
});

describe('nameForText', () => {
  it('uses "called"/"named", else the main words, else a fallback', () => {
    expect(nameForText('a site named "Blue Door" for a cafe')).toBe('blue-door');
    expect(nameForText('build me a website for my dog walking business')).toBe(
      'dog-walking-website'
    );
    expect(nameForText('build me something')).toBe('something');
    expect(nameForText('make a new one')).toBe('new-project');
  });
});
