import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/audio/sfx', () => ({ sfx: { play: () => undefined } }));

import { BEETLE, DARTFROG, ENEMIES, FIORD_MIX, GEYSER_MIX, MOST_AT_ONCE, OTTER, TOAD, VOLCANO_MIX, WEAPONS, type EnemyKind } from '../src/config/balance';
import { CHAPTERS, kitOf } from '../src/config/chapters';
import type { Enemy } from '../src/entities/Enemy';
import { gentleMix } from '../src/systems/crawlers';
import { upgradeSecondWeapon } from '../src/systems/upgrades';
import { Fields } from '../src/weapons/Fields';

const map = (id: string) => CHAPTERS.find((c) => c.id === id)!;

describe('the volcano, the geyser fields and the fiord', () => {
  it('bring a second and a third weapon of their own', () => {
    expect(kitOf(map('volcano'))).toMatchObject({ second: WEAPONS.flamethrower, heavy: WEAPONS.lavaBall });
    expect(kitOf(map('geysers'))).toMatchObject({ second: WEAPONS.steamJet, heavy: WEAPONS.pocketGeyser });
    expect(kitOf(map('fiord'))).toMatchObject({ second: WEAPONS.sparker, heavy: WEAPONS.stormBuoy });
  });

  it('have their own animals, never too many at once', () => {
    const own: [typeof VOLCANO_MIX, EnemyKind[]][] = [[VOLCANO_MIX, ['salamander', 'beetle']], [GEYSER_MIX, ['toad', 'dartfrog']], [FIORD_MIX, ['eel', 'otter']]];
    for (const [mix, kinds] of own) {
      const from = kinds.map((k) => mix.find((m) => m.kind === k)!.fromWave);
      expect(new Set(from).size).toBe(2); // one new thing at a time
    }
    for (const k of ['salamander', 'beetle', 'toad', 'eel', 'otter'] as const) expect(MOST_AT_ONCE[k]).toBeLessThan(6);
  });

  it('spare those who switched spiders off the big beetle, but not the salamander', () => {
    const kinds = gentleMix(VOLCANO_MIX, false).map((m) => m.kind);
    expect(kinds).not.toContain('beetle');
    expect(kinds).toContain('salamander');
  });

  it('take upgrades to their weapons too', () => {
    const jet = upgradeSecondWeapon(WEAPONS.steamJet, ['scatterPellets']);
    expect(jet.pellets).toBeGreaterThan(WEAPONS.steamJet.pellets);
    expect(jet.recoilPx).toBe(WEAPONS.steamJet.recoilPx);
  });

  it('warn before every attack', () => {
    expect(BEETLE.turnMs).toBeGreaterThan(400);
    expect(BEETLE.popMs).toBeGreaterThan(600);
    expect(TOAD.aimMs).toBeGreaterThan(400);
    expect(TOAD.flopWarnMs).toBeGreaterThan(600);
    expect(OTTER.aimMs).toBeGreaterThan(300);
    expect(DARTFROG.leapMs).toBeGreaterThan(300);
  });

  it('let a beetle hurt its friends more than the kiwi', () => {
    expect(BEETLE.popEnemyDamage).toBeGreaterThan(BEETLE.popDamage);
  });
});

describe('lava pools and buoys', () => {
  const thing = () => {
    const o: Record<string, unknown> = { width: 128, alpha: 0, destroy: () => undefined };
    return new Proxy(o, { get: (t, k) => (k in t ? t[k as string] : () => thing()) });
  };
  const scene = { add: { image: thing, graphics: thing } } as never;
  const animal = (kind: EnemyKind, x: number, more = {}) => {
    const e = { active: true, untargetable: false, lift: 0, fireproof: false, x, y: 0, stats: ENEMIES[kind], stunned: 0, chill: () => undefined, ignite: () => undefined, shock: () => e.stunned++, ...more };
    return e;
  };
  const run = (f: Fields, es: ReturnType<typeof animal>[], ms: number) => {
    for (let t = 0; t <= ms; t += 16) f.update(t, 16, es as unknown as Enemy[]);
  };

  it('burn who stands in them, but not a salamander, nor a frog in the air', () => {
    const hits: unknown[] = [];
    const f = new Fields(scene, (e) => hits.push(e), () => undefined, () => undefined);
    const [rat, salamander, frog] = [animal('rat', 20), animal('salamander', 20, { fireproof: true }), animal('dartfrog', 20, { lift: 1.5 })];
    f.addCloud({ x: 0, y: 0 }, 100, WEAPONS.lavaBall.cloud, 0);
    run(f, [rat, salamander, frog], 1500);
    expect(hits).toContain(rat);
    expect(hits).not.toContain(salamander);
    expect(hits).not.toContain(frog);
  });

  it('strike everyone near in turn, and nobody far', () => {
    const hits: unknown[] = [];
    const sparks: unknown[] = [];
    const f = new Fields(scene, (e) => hits.push(e), () => undefined, (path) => sparks.push(path));
    const [a, b, far] = [animal('rat', 60), animal('rat', -90), animal('rat', 600)];
    f.addStand('buoy', { x: 0, y: 0 }, WEAPONS.stormBuoy.lureMs, 0, { zap: WEAPONS.stormBuoy.zap });
    run(f, [a, b, far], 2600);
    expect(hits.length).toBeGreaterThan(4);
    expect(sparks).toHaveLength(hits.length);
    expect(Math.abs(hits.filter((h) => h === a).length - hits.filter((h) => h === b).length)).toBeLessThan(2);
    expect(hits).not.toContain(far);
    expect(a.stunned).toBeGreaterThan(1);
    run(f, [a, b], WEAPONS.stormBuoy.lureMs + 50);
    expect(f.views()).toHaveLength(0);
  });
});
