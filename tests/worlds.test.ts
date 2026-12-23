import { describe, expect, it } from 'vitest';
import { AUTUMN, CAVES, ENEMIES, FERRET, FIORD, GEYSERS, GOAT, KIWI, STAG, VOLCANO, WALLABY, WEAPONS, WHITE_POSSUM } from '../src/config/balance';
import { CHAPTERS, castOf } from '../src/config/chapters';
import { DIFFICULTIES } from '../src/config/difficulty';
import { BOUNTIES } from '../src/config/modes';
import { crackAt, distanceToPath, evenGaps, fanAngles, landingSpot, nextTurn, sparkChain, ventAt, waveHits } from '../src/systems/hazards';
import { upgradeMainWeapon } from '../src/systems/upgrades';
import { loadWorlds, markWorld, offerWays } from '../src/systems/worlds';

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

describe('geysers', () => {
  const c = { hotMs: 900, coolMs: 700 };
  const v = { warnFrom: 5000, at: 6400 };
  it('bubble, go off, and calm down', () => {
    expect(ventAt(4999, v, c)).toEqual({ state: 'quiet', heat: 0 });
    expect(ventAt(5000, v, c).state).toBe('warning');
    expect(ventAt(6399, v, c).heat).toBeLessThanOrEqual(0.5);
    expect(ventAt(6400, v, c)).toEqual({ state: 'hot', heat: 1 });
    expect(ventAt(7300, v, c).state).toBe('cooling');
    expect(ventAt(8000, v, c)).toEqual({ state: 'over', heat: 0 });
  });
  it('take their turns like clockwork', () => {
    expect(nextTurn(0, 800, 8000)).toBe(800);
    expect(nextTurn(801, 800, 8000)).toBe(8800);
    expect(nextTurn(8800, 800, 8000)).toBe(8800);
  });
  it('are done with one round before the next, on every difficulty', () => {
    const longest = Math.max(...Object.values(DIFFICULTIES).map((d) => d.warn));
    expect(GEYSERS.warnMs * longest + GEYSERS.hotMs + GEYSERS.coolMs).toBeLessThan(GEYSERS.cycleMs);
    expect(GEYSERS.warnMs).toBeGreaterThan(1000);
    expect(GEYSERS.damage).toBeLessThan(KIWI.maxHealth / 10);
  });
  it('throw to open ground, straight on if there is room', () => {
    const from = { x: 0, y: 0 };
    expect(landingSpot(from, 0, 100, () => true)).toEqual({ x: 100, y: 0 });
    const p = landingSpot(from, 0, 100, (x) => x < 0);
    expect(p.x).toBeLessThan(0);
    expect(landingSpot(from, 0, 100, () => false)).toEqual(from);
  });
});

describe('rings of water', () => {
  const o = { x: 0, y: 0 };
  it('have gaps to slip through, wide enough for a kiwi', () => {
    const gaps = evenGaps(0.5, 3);
    const on = (a: number, r = 200) => waveHits({ x: Math.cos(a) * r, y: Math.sin(a) * r }, o, 200, gaps, 0.66, 20);
    for (const g of gaps) expect(on(g)).toBe(false);
    expect(on(0.5 + Math.PI / 3)).toBe(true);
    expect(on(0.5 + Math.PI / 3, 150)).toBe(false);
    expect(on(0.5 + Math.PI / 3, 260)).toBe(false);
    expect(WALLABY.ringGap * 150).toBeGreaterThan(KIWI.radius * 3);
  });
  it('are over before the Wallaby has caught its breath', () => expect(((WALLABY.ringRange - 30) / WALLABY.ringSpeed) * 1000).toBeLessThan(WALLABY.tiredMs + WALLABY.recoverMs.wave));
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

describe('falling rocks and lightning', () => {
  it('warn long enough to walk out of the circle', () => {
    for (const r of [VOLCANO.rocks, CAVES.rocks, FIORD.bolts]) {
      expect(r.warnMs).toBeGreaterThan(1000);
      expect((220 * r.warnMs) / 1000).toBeGreaterThan(r.radius * 1.5); // the kiwi walks faster than that
      expect(r.enemyDamage).toBeGreaterThan(0);
    }
  });
});

describe('the new worlds', () => {
  it('bring no predator the gallery does not know, and bosses with a weak moment', () => {
    for (const c of CHAPTERS) for (const id of castOf(c)) if (id !== 'kiwi') expect(ENEMIES[id].name).toBeTruthy();
    for (const mul of [STAG.stuckDamageMul, GOAT.stunDamageMul, WHITE_POSSUM.dropDazeDamageMul, FERRET.landDazeDamageMul, WALLABY.tiredDamageMul]) expect(mul).toBeGreaterThan(1);
    expect(BOUNTIES.length).toBe(CHAPTERS.length);
  });
  it('hide some of the wave in the leaves, never all of it', () => {
    expect(AUTUMN.hideChance).toBeGreaterThan(0);
    expect(AUTUMN.hideChance).toBeLessThan(0.6);
  });
  it('have main weapons that upgrades make stronger', () => {
    for (const w of [WEAPONS.leafBlades, WEAPONS.glowBeam, WEAPONS.emberBlaster, WEAPONS.mudPopper, WEAPONS.surgeCannon]) expect(upgradeMainWeapon(w, ['mainDamage']).damage).toBeGreaterThan(w.damage);
    const { emberBlaster: e } = WEAPONS;
    expect(upgradeMainWeapon(e, ['mainDamage']).burnDamage).toBeGreaterThan(e.burnDamage!);
  });
});

describe('the portals', () => {
  it('open two different ways, somewhere new first', () => {
    for (let k = 0; k < 40; k++) {
      const ways = offerWays([2, 5, 7], (c) => c === 7, Math.random);
      expect(ways.length).toBe(2);
      expect(ways[0]).toBe(7);
      expect([2, 5]).toContain(ways[1]);
    }
    expect(offerWays([], () => true, Math.random)).toEqual([]);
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
