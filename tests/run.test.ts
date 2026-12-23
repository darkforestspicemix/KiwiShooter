import { describe, expect, it } from 'vitest';
import { KIWI, UPGRADE_TUNING as T, WEAPONS } from '../src/config/balance';
import { CHAPTERS, STAGES, chapterFirstWave, isLastChapter, pathTo } from '../src/config/chapters';
import { Charges } from '../src/systems/abilities';
import { FRESH_RUN, isRunState, newRun, nextChapter } from '../src/systems/run';
import { UPGRADES, countOf, drawCards, kiwiMods, upgradeMainWeapon, upgradeHeavyWeapon, upgradeSecondWeapon, type UpgradeId } from '../src/systems/upgrades';
import { createRng } from '../src/systems/rng';

describe('chapters', () => {
  it('start every 5 waves, by how far into the run they come', () => {
    expect(CHAPTERS.map((_, c) => chapterFirstWave(c))).toEqual([1, 6, 11, 6, 11, 11, 6, 11, 6, 11]);
  });
  it('offer a choice of ways on from every map but the last, always one stage further', () => {
    expect(STAGES).toBe(3);
    CHAPTERS.forEach((c, i) => {
      if (isLastChapter(i)) expect(c.next).toEqual([]);
      else expect(c.next.length).toBeGreaterThanOrEqual(2);
      expect(isLastChapter(i)).toBe(c.stage === STAGES - 1);
      for (const n of c.next) expect(CHAPTERS[n].stage).toBe(c.stage + 1);
    });
  });
  it('can all be reached from the first', () => {
    CHAPTERS.forEach((c, i) => {
      const path = pathTo(i);
      expect(path.length).toBe(c.stage);
      [...path, i].slice(1).forEach((to, k) => expect(CHAPTERS[path[k]].next).toContain(to));
      if (i) expect(path[0]).toBe(0);
    });
  });
  it('have a main weapon, a boss, a portal colour and a seed of their own', () => {
    const own = (of: (c: (typeof CHAPTERS)[0]) => unknown) => expect(new Set(CHAPTERS.map(of)).size).toBe(CHAPTERS.length);
    own((c) => c.mainWeapon.name);
    own((c) => c.boss);
    own((c) => c.portalColor);
    own((c) => c.mapSeed);
    own((c) => c.biome);
  });
});

describe('run state', () => {
  it('starts fresh', () => {
    expect(newRun()).toEqual({ mode: 'campaign', fightMs: 0, goalsWon: 0, difficulty: 'medium', chapter: 0, path: [], firstWave: 1, score: 0, kills: 0, health: null, callCharge: 0, upgrades: [] });
  });
  it('carries what was earned into the next chapter, without sharing the upgrade list', () => {
    const run = { ...newRun(), upgrades: ['mainDamage'] as UpgradeId[] };
    const next = nextChapter(run, { score: 1200, kills: 80, health: 64, callCharge: 40 });
    expect(next).toMatchObject({ chapter: 1, firstWave: 6, score: 1200, kills: 80, health: 64, callCharge: 40, upgrades: ['mainDamage'] });
    next.upgrades.push('maxHealth');
    expect(run.upgrades).toEqual(['mainDamage']);
  });
  it('goes where the player chose, and remembers the way', () => {
    const carry = { score: 0, kills: 0, health: 100, callCharge: 0 };
    const autumn = nextChapter(newRun(), carry, 3);
    expect(autumn).toMatchObject({ chapter: 3, firstWave: 6, path: [0] });
    expect(nextChapter(autumn, carry, 5)).toMatchObject({ chapter: 5, firstWave: 11, path: [0, 3] });
    expect(newRun(4)).toMatchObject({ chapter: 4, firstWave: 11, path: [0, 3] });
  });
  it('tells a run apart from the fresh-run marker and empty data', () => {
    expect(isRunState(newRun())).toBe(true);
    expect(isRunState(FRESH_RUN)).toBe(false);
    expect(isRunState({})).toBe(false);
    expect(isRunState(undefined)).toBe(false);
  });
});

describe('upgrade cards', () => {
  it('draws 3 different cards', () => {
    const cards = drawCards([], createRng(1));
    expect(cards).toHaveLength(3);
    expect(new Set(cards.map((c) => c.id)).size).toBe(3);
  });
  it('never offers a maxed upgrade', () => {
    const owned: UpgradeId[] = ['doubleDash', 'mortarCluster'];
    for (let seed = 0; seed < 200; seed++) {
      for (const c of drawCards(owned, createRng(seed))) expect(['doubleDash', 'mortarCluster']).not.toContain(c.id);
    }
  });
  it('offers fewer cards when almost everything is maxed', () => {
    const owned = UPGRADES.flatMap((u) => Array(u.maxStacks).fill(u.id)) as UpgradeId[];
    expect(drawCards(owned.slice(1), createRng(1))).toHaveLength(1);
    expect(drawCards(owned, createRng(1))).toHaveLength(0);
  });
});

describe('upgrade effects', () => {
  it('main-weapon upgrades stack and apply to whatever weapon is in slot 1', () => {
    const owned: UpgradeId[] = ['mainDamage', 'mainDamage', 'mainRate', 'mainPierce'];
    const fern = upgradeMainWeapon(WEAPONS.fernFlinger, owned);
    expect(fern.damage).toBeCloseTo(WEAPONS.fernFlinger.damage * (1 + 2 * T.mainDamagePerStack));
    expect(fern.fireIntervalMs).toBeCloseTo(WEAPONS.fernFlinger.fireIntervalMs / (1 + T.mainRatePerStack));
    expect(fern.pierce).toBe(1);
    // A different slot-1 weapon gets the same boosts.
    const other = upgradeMainWeapon({ ...WEAPONS.fernFlinger, name: 'Other', damage: 20 }, owned);
    expect(other.damage).toBeCloseTo(20 * (1 + 2 * T.mainDamagePerStack));
  });
  it('scatter, mortar and kiwi upgrades', () => {
    const owned: UpgradeId[] = ['scatterPellets', 'scatterPush', 'mortarQuick', 'mortarCluster', 'maxHealth', 'doubleDash', 'loudCall'];
    const sc = upgradeSecondWeapon(WEAPONS.kauriScatter, owned);
    expect(sc.pellets).toBe(WEAPONS.kauriScatter.pellets + T.scatterPelletsPerStack);
    expect(sc.knockback).toBeCloseTo(WEAPONS.kauriScatter.knockback * (1 + T.scatterPushPerStack));
    const mo = upgradeHeavyWeapon(WEAPONS.moaMortar, owned);
    expect(mo.fireIntervalMs).toBeCloseTo(WEAPONS.moaMortar.fireIntervalMs * (1 - T.mortarQuickPerStack));
    expect(mo.cluster).toBe(T.mortarClusterCount);
    expect(kiwiMods(KIWI.maxHealth, owned)).toEqual({ maxHealth: KIWI.maxHealth + T.maxHealthPerStack, dashCharges: 2, callChargeMul: 1 + T.callChargePerStack });
  });
  it('without upgrades nothing changes', () => {
    expect(upgradeMainWeapon(WEAPONS.fernFlinger, [])).toEqual({ ...WEAPONS.fernFlinger, pierce: 0 });
    expect(countOf([], 'mainDamage')).toBe(0);
  });
});

describe('Charges', () => {
  it('with one charge behaves like a cooldown', () => {
    const c = new Charges(1, 1000);
    expect(c.tryUse(0)).toBe(true);
    expect(c.tryUse(999)).toBe(false);
    expect(c.progress(500)).toBeCloseTo(0.5);
    expect(c.tryUse(1000)).toBe(true);
  });
  it('with two charges allows two in a row, recharging one at a time', () => {
    const c = new Charges(2, 1000);
    expect(c.tryUse(0)).toBe(true);
    expect(c.tryUse(10)).toBe(true);
    expect(c.tryUse(20)).toBe(false);
    expect(c.available(1000)).toBe(1); // first back at 1000
    expect(c.available(2000)).toBe(2); // second back at 2000
  });
  it('raising the max adds a charge straight away', () => {
    const c = new Charges(1, 1000);
    c.tryUse(0);
    c.max = 2;
    expect(c.available(10)).toBe(1);
  });
});
