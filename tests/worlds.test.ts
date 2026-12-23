import { describe, expect, it } from 'vitest';
import { AUTUMN, CAVES, ENEMIES, GOAT, STAG, VOLCANO, WEAPONS, WHITE_POSSUM } from '../src/config/balance';
import { CHAPTERS, castOf } from '../src/config/chapters';
import { BOUNTIES } from '../src/config/modes';
import { crackAt, distanceToPath, fanAngles, sparkChain } from '../src/systems/hazards';
import { upgradeMainWeapon } from '../src/systems/upgrades';
import { loadWorlds, markWorld } from '../src/systems/worlds';

describe('lava cracks', () => {
  const c = { cycleMs: 10000, warnMs: 2000, hotMs: 3000, coolMs: 1000 };
  it('stay cold, glow as a warning, burn, and cool', () => {
    expect(crackAt(0, c).state).toBe('cold');
    expect(crackAt(3999, c)).toEqual({ state: 'cold', heat: 0 });
    expect(crackAt(4000, c).state).toBe('warning');
    expect(crackAt(6000, c)).toEqual({ state: 'hot', heat: 1 });
    expect(crackAt(9000, c).state).toBe('cooling');
    expect(crackAt(10000, c).state).toBe('cold');
  });
  it('warn before they burn, at any time and offset', () => {
    let last = crackAt(-7, c).state;
    for (let t = 0; t < 40000; t += 50) {
      const { state, heat } = crackAt(t, c);
      if (state === 'hot') expect(['hot', 'warning']).toContain(last);
      expect(heat).toBeGreaterThanOrEqual(0);
      expect(heat).toBeLessThanOrEqual(1);
      last = state;
    }
  });
  it('leave time to step aside, and most of the ground cold', () => {
    expect(VOLCANO.warnMs).toBeGreaterThan(1000);
    expect(VOLCANO.hotMs / VOLCANO.cycleMs).toBeLessThan(0.35);
  });
  it('know how far away you are', () => {
    const path = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }];
    expect(distanceToPath({ x: 50, y: 30 }, path)).toBeCloseTo(30);
    expect(distanceToPath({ x: 130, y: 50 }, path)).toBeCloseTo(30);
    expect(distanceToPath({ x: -30, y: -40 }, path)).toBeCloseTo(50);
  });
});

describe('sparks', () => {
  const at = (x: number, y = 0) => ({ x, y });
  it('jump to the nearest one not hit yet, within reach', () => {
    const [a, b, c, far] = [at(0), at(50), at(90), at(400)];
    expect(sparkChain(a, [a, c, b, far], 2, 100)).toEqual([b, c]);
    expect(sparkChain(a, [a, c, b, far], 5, 100)).toEqual([b, c]);
    expect(sparkChain(a, [a, far], 2, 100)).toEqual([]);
  });
});

describe('the leaf gale', () => {
  it('fans out around the aim, with the gaps moving from one volley to the next', () => {
    const even = fanAngles(0, 5, 1, 0);
    const odd = fanAngles(0, 5, 1, 1);
    expect([even.length, odd.length]).toEqual([5, 4]);
    expect(even[2]).toBeCloseTo(0);
    odd.forEach((a, i) => expect(a).toBeCloseTo((even[i] + even[i + 1]) / 2));
  });
});

describe('falling rocks', () => {
  it('warn long enough to walk out of the circle', () => {
    for (const r of [VOLCANO.rocks, CAVES.rocks]) {
      expect(r.warnMs).toBeGreaterThan(1000);
      expect((220 * r.warnMs) / 1000).toBeGreaterThan(r.radius * 1.5); // the kiwi walks faster than that
      expect(r.enemyDamage).toBeGreaterThan(0);
    }
  });
});

describe('the new worlds', () => {
  it('bring no predator the gallery does not know, and bosses with a weak moment', () => {
    for (const c of CHAPTERS) for (const id of castOf(c)) if (id !== 'kiwi') expect(ENEMIES[id].name).toBeTruthy();
    for (const mul of [STAG.stuckDamageMul, GOAT.stunDamageMul, WHITE_POSSUM.dropDazeDamageMul]) expect(mul).toBeGreaterThan(1);
    expect(BOUNTIES.length).toBe(CHAPTERS.length);
  });
  it('hide some of the wave in the leaves, never all of it', () => {
    expect(AUTUMN.hideChance).toBeGreaterThan(0);
    expect(AUTUMN.hideChance).toBeLessThan(0.6);
  });
  it('have main weapons that upgrades make stronger', () => {
    for (const w of [WEAPONS.leafBlades, WEAPONS.glowBeam, WEAPONS.emberBlaster]) expect(upgradeMainWeapon(w, ['mainDamage']).damage).toBeGreaterThan(w.damage);
    const { emberBlaster: e } = WEAPONS;
    expect(upgradeMainWeapon(e, ['mainDamage']).burnDamage).toBeGreaterThan(e.burnDamage!);
  });
});

describe('visited worlds', () => {
  it('are remembered once each, and survive blocked storage', () => {
    const m = new Map<string, string>();
    const st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    markWorld('bush', st);
    markWorld('caves', st);
    markWorld('bush', st);
    expect([...loadWorlds(st)]).toEqual(['bush', 'caves']);
    m.set('kiwi-shooter.worlds', '{oops');
    expect(loadWorlds(st).size).toBe(0);
    const broken = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
    expect(() => markWorld('bush', broken)).not.toThrow();
  });
});
