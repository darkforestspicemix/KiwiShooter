import { describe, expect, it } from 'vitest';
import { ENEMIES, type EnemyKind } from '../src/config/balance';
import { GALLERY } from '../src/config/gallery';
import { CHAPTERS } from '../src/config/chapters';
import { CHARACTERS } from '../src/view3d/characters';
import { firstAppearance, loadMet, markMet } from '../src/systems/bestiary';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('met characters', () => {
  it('know the kiwi from the start and remember new meetings once', () => {
    const st = mem();
    expect([...loadMet(st)]).toEqual(['kiwi']);
    expect(markMet('rat', st)).toBe(true);
    expect(markMet('rat', st)).toBe(false);
    expect(loadMet(st).has('rat')).toBe(true);
  });
  it('survive broken or blocked storage', () => {
    const corrupt = { getItem: () => 'not json', setItem: () => {} };
    expect([...loadMet(corrupt)]).toEqual(['kiwi']);
    const blocked = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
    expect(() => markMet('cat', blocked)).not.toThrow();
  });
});

describe('first appearance', () => {
  it("matches the chapters: rats on wave 1, bosses on their chapter's last wave", () => {
    expect(firstAppearance('rat')).toEqual({ wave: 1, chapter: CHAPTERS[0].name });
    expect(firstAppearance('boar')).toEqual({ wave: 5, chapter: CHAPTERS[0].name });
    expect(firstAppearance('stoat')).toEqual({ wave: 6, chapter: CHAPTERS[1].name });
    expect(firstAppearance('matriarch')).toEqual({ wave: 10, chapter: CHAPTERS[1].name });
    expect(firstAppearance('hedgehog')).toEqual({ wave: 11, chapter: CHAPTERS[2].name });
    expect(firstAppearance('bighog')).toEqual({ wave: 15, chapter: CHAPTERS[2].name });
  });
  it('every predator appears somewhere', () => {
    for (const kind of Object.keys(ENEMIES) as EnemyKind[]) expect(firstAppearance(kind)).not.toBeNull();
  });
});

describe('gallery entries', () => {
  it('one per character, each with a 3D model', () => {
    const ids = GALLERY.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of Object.keys(CHARACTERS)) expect(ids).toContain(id);
  });
  it('bosses are marked as bosses', () => {
    for (const g of GALLERY) if (['boar', 'matriarch', 'bighog'].includes(g.id)) expect(g.role).toBe('Boss');
  });
});
