import { afterEach, describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/config/chapters';
import * as balance from '../src/config/balance';
import { DIFFICULTIES } from '../src/config/difficulty';
import { GALLERY } from '../src/config/gallery';
import { loadLanguage, num, setLanguage, t } from '../src/i18n';
import { PL } from '../src/i18n.pl';
import { BOUNTIES, GOAL_LOST, GOAL_WON, MODES, TRICK_HINT } from '../src/config/modes';
import { UPGRADES } from '../src/systems/upgrades';

const store = (v: Record<string, string> = {}) => ({ getItem: (k: string) => v[k] ?? null, setItem: (k: string, x: string) => void (v[k] = x) });

/** Every value under one of these names, anywhere in the config. */
function texts(o: unknown, names: string[], out = new Set<string>(), seen = new Set<unknown>()): Set<string> {
  if (!o || typeof o !== 'object' || seen.has(o)) return out;
  seen.add(o);
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === 'string' && names.includes(k)) out.add(v);
    else texts(v, names, out, seen);
  }
  return out;
}

describe('languages', () => {
  afterEach(() => setLanguage('en', store()));

  it('remembers the choice, and goes by the browser the first time', () => {
    const st = store();
    expect(loadLanguage(st, 'pl-PL')).toBe('pl');
    expect(loadLanguage(st, 'de')).toBe('en');
    expect(loadLanguage(st, undefined)).toBe('en');
    setLanguage('pl', st);
    expect(loadLanguage(st, 'en-NZ')).toBe('pl');
  });

  it('survives blocked storage', () => {
    const broken = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
    expect(loadLanguage(broken, 'pl')).toBe('pl');
    setLanguage('pl', broken);
    expect(t('PLAY')).toBe('GRAJ');
  });

  it('fills in places and keeps unknown texts', () => {
    expect(t('WAVE {wave}', { wave: 3 })).toBe('WAVE 3');
    setLanguage('pl', store());
    expect(t('WAVE {wave}', { wave: 3 })).toBe('FALA 3');
    expect(t('something new')).toBe('something new');
    expect(num(12345).replace(/\s/g, ' ')).toBe('12 345');
    expect(num(1234).replace(/\s/g, ' ')).toBe('1 234');
  });

  it('has Polish for everything in the config', () => {
    const all = [
      ...texts(balance, ['name', 'short', 'hint']),
      ...texts(CHAPTERS, ['name', 'subtitle', 'bossHint', 'mainWeaponHint', 'hint']),
      ...texts(DIFFICULTIES, ['label', 'blurb']),
      ...texts(GALLERY, ['name', 'role', 'description', 'attacks', 'tip']),
      ...texts(UPGRADES, ['name', 'text', 'group']),
      ...texts(MODES, ['name', 'blurb']),
      ...texts(BOUNTIES, ['name']),
      ...[TRICK_HINT, GOAL_WON, GOAL_LOST].flatMap((o) => Object.values(o)),
    ];
    expect(all.length).toBeGreaterThan(90);
    expect(all.filter((x) => !(x in PL))).toEqual([]);
  });

  it('has Polish for everything the screens say', () => {
    const files = Object.entries(import.meta.glob<string>('../src/**/*.ts', { query: '?raw', import: 'default', eager: true })).filter(([f]) => !f.includes('i18n'));
    const said = files.flatMap(([, code]) => [...code.matchAll(/\bt\((?:[\w.!() ]+ \? )?'([^']+)'(?: : '([^']+)')?/g)].flatMap((m) => [m[1], m[2]].filter(Boolean)));
    expect(said.length).toBeGreaterThan(60);
    expect([...new Set(said)].filter((x) => !(x in PL))).toEqual([]);
  });

  it('keeps the same places in both languages, and the numbers from the balance sheet', () => {
    const places = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const [en, pl] of Object.entries(PL)) expect(places(pl), en).toBe(places(en));
    for (const u of UPGRADES) expect(PL[u.text], u.id).not.toContain('#');
  });
});
