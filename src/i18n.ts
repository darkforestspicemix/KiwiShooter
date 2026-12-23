import { PL } from './i18n.pl';

/** Languages of the game. English texts double as the keys, so whatever isn't translated still reads. */
export type Language = 'en' | 'pl';

export const LANGUAGES: Record<Language, string> = { en: 'ENGLISH', pl: 'POLSKI' };

const KEY = 'kiwi-shooter.language';
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

function storage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** The saved choice, or the browser's language the first time. Never throws. */
export function loadLanguage(st: Storage | undefined = storage(), browser: string | undefined = globalThis.navigator?.language): Language {
  let saved: string | null | undefined;
  try {
    saved = st?.getItem(KEY);
  } catch {
    /* storage blocked: go by the browser */
  }
  if (saved === 'en' || saved === 'pl') return saved;
  return browser?.toLowerCase().startsWith('pl') ? 'pl' : 'en';
}

let current: Language | null = null;

export function language(): Language {
  return (current ??= loadLanguage());
}

export function setLanguage(l: Language, st: Storage | undefined = storage()): void {
  current = l;
  if (globalThis.document) document.documentElement.lang = l;
  try {
    st?.setItem(KEY, l);
  } catch {
    /* storage blocked: the choice just won't persist */
  }
}

export function otherLanguage(l: Language): Language {
  return l === 'en' ? 'pl' : 'en';
}

/** `text` in the chosen language, with `{name}` places filled in. */
export function t(text: string, values: Record<string, string | number> = {}): string {
  const s = language() === 'pl' ? (PL[text] ?? text) : text;
  return s.replace(/\{(\w+)\}/g, (all, k: string) => (k in values ? String(values[k]) : all));
}

/** A number with the language's own thousands separator. */
export function num(n: number): string {
  // Polish leaves four-digit numbers unbroken by default; scores read better grouped.
  return language() === 'pl' ? n.toLocaleString('pl', { useGrouping: 'always' as unknown as boolean }) : n.toLocaleString('en');
}
