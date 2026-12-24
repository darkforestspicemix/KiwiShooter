import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/audio/sfx', () => ({ sfx: { play: () => undefined } }));

import { AUTUMN_MIX, COAST_MIX, CRAB, ENEMIES, HARE, JELLYFISH, MOST_AT_ONCE, OCTOPUS, PACK_KINDS, TAHR, WASP, WEAPONS, WEASEL, WINTER_MIX, type EnemyKind } from '../src/config/balance';
import { CHAPTERS, kitOf } from '../src/config/chapters';
import { BOUNTIES } from '../src/config/modes';
import type { Enemy } from '../src/entities/Enemy';
import { gentleMix } from '../src/systems/crawlers';
import { Fields } from '../src/weapons/Fields';
import { Rollers, type RollersHost } from '../src/weapons/Rollers';

const map = (id: string) => CHAPTERS.find((c) => c.id === id)!;

/** Stands in for anything Phaser draws. */
const thing = (): never => {
  const o: Record<string, unknown> = { width: 64, alpha: 0, scaleX: 1, active: true };
  const p: unknown = new Proxy(o, { get: (t, k) => (k === 'destroy' ? () => void (t.active = false) : k === 'setScale' ? (n: number) => ((t.scaleX = n), p) : k in t ? t[k as string] : () => p) });
  return p as never;
};
const scene = { add: { image: thing, graphics: thing } } as never;

const animal = (kind: EnemyKind, x: number, y = 0) => {
  const e = { active: true, untargetable: false, lift: 0, x, y, stats: ENEMIES[kind], knocked: 0, dazed: 0, knock: () => e.knocked++, daze: () => e.dazed++, chill: () => undefined, ignite: () => undefined, shock: () => undefined };
  return e;
};
type Animal = ReturnType<typeof animal>;

describe('the Alps, the Coast and the Autumn Forest', () => {
  it('bring a second and a third weapon of their own', () => {
    expect(kitOf(map('winter'))).toMatchObject({ second: WEAPONS.snowBlower, heavy: WEAPONS.rollingSnowball });
    expect(kitOf(map('coast'))).toMatchObject({ second: WEAPONS.pincers, heavy: WEAPONS.pufferMine });
    expect(kitOf(map('autumn'))).toMatchObject({ second: WEAPONS.leafWhirl, heavy: WEAPONS.beehive });
  });

  it('have their own animals, never more than two new ones in a wave, each with a hint', () => {
    const own: [typeof WINTER_MIX, EnemyKind[]][] = [[WINTER_MIX, ['hare', 'tahr']], [COAST_MIX, ['crab', 'octopus', 'jellyfish']], [AUTUMN_MIX, ['wasp', 'weasel']]];
    for (const [mix, kinds] of own) {
      const mine = kinds.map((k) => mix.find((m) => m.kind === k)!);
      expect(new Set(mine.map((m) => m.fromWave)).size).toBe(kinds.length);
      for (const m of mine) expect(m.hint).toBeTruthy();
      for (const k of kinds) expect(MOST_AT_ONCE[k]).toBeLessThan(PACK_KINDS.includes(k) ? 10 : 7);
    }
  });

  it('put them on wanted posters', () => {
    const wanted = Object.values(BOUNTIES).flat().map((b) => b.kind);
    for (const k of ['hare', 'tahr', 'crab', 'octopus', 'wasp', 'weasel'] as const) expect(wanted).toContain(k);
  });

  it('spare those who switched spiders off the wasps', () => {
    const kinds = gentleMix(AUTUMN_MIX, false).map((m) => m.kind);
    expect(kinds).not.toContain('wasp');
    expect(kinds).toContain('weasel');
  });

  it('warn before every attack', () => {
    for (const ms of [HARE.turnMs, TAHR.pawMs, TAHR.rearMs, CRAB.raiseMs, OCTOPUS.aimMs, JELLYFISH.warnMs, WASP.aimMs, WEASEL.danceMs]) expect(ms).toBeGreaterThan(400);
  });

  it('never hold the kiwi for long', () => {
    expect(CRAB.holdMs).toBeLessThan(1000);
    expect(HARE.numbMs).toBeLessThan(1200);
  });
});

describe('big snowballs', () => {
  const setup = (more: Partial<RollersHost> = {}) => {
    const log = { hurt: [] as unknown[], kiwi: 0, puffs: [] as number[] };
    const host: RollersHost = { kiwi: { x: 9999, y: 0 }, hurtEnemy: (e) => void log.hurt.push(e), hitKiwi: () => (log.kiwi++, true), blocked: () => false, puff: (_, r) => void log.puffs.push(r), ...more };
    const balls = new Rollers(scene, host);
    const run = (es: Animal[], ms: number) => {
      for (let t = 0; t <= ms; t += 16) balls.update(16, es as unknown as Enemy[], t);
    };
    return { balls, log, run };
  };
  const plan = WEAPONS.rollingSnowball.roll!;

  it('grow, take everyone on the line along once, and burst at the end', () => {
    const { balls, log, run } = setup();
    let burst: { x: number } | null = null;
    const [a, b, aside] = [animal('rat', 200), animal('rat', 330), animal('rat', 200, 200)];
    balls.roll({ x: 50, y: 0 }, 0, 400, plan, (at) => void (burst = at));
    run([a, b, aside], 200);
    // At the very edge of the map it is over at once: start further in.
    const again = setup();
    let end: { x: number } | null = null;
    const [c, d, off] = [animal('rat', 400, 500), animal('rat', 530, 500), animal('rat', 400, 700)];
    again.balls.roll({ x: 200, y: 500 }, 0, 480, plan, (at) => void (end = at));
    again.run([c, d, off], 500);
    expect(again.balls.views()[0].size).toBeGreaterThan(plan.fromRadius);
    again.run([c, d, off], 1200);
    expect(again.log.hurt).toEqual([c, d]);
    expect(c.knocked).toBe(1);
    expect(end!.x).toBeGreaterThan(660);
    expect(again.balls.views()).toHaveLength(0);
    expect(burst).not.toBeNull();
    expect(log.puffs).toHaveLength(1);
  });

  it('of a tahr hit the kiwi once, and can be shot apart first', () => {
    const { balls, log, run } = setup({ kiwi: { x: 500, y: 500 } });
    balls.butt({ x: 200, y: 500 }, 0);
    run([], 2600);
    expect(log.kiwi).toBe(1);

    const other = setup({ kiwi: { x: 500, y: 500 } });
    other.balls.butt({ x: 200, y: 500 }, 0);
    other.run([], 200);
    const at = other.balls.views()[0];
    expect(other.balls.shoot({ x: at.x, y: at.y + 300 }, 99)).toBe(false);
    expect(other.balls.shoot(at, TAHR.ballHealth)).toBe(true);
    other.run([], 2600);
    expect(other.log.kiwi).toBe(0);
  });

  it('stop at a rock', () => {
    const { balls, log, run } = setup({ blocked: (x) => x > 400 });
    balls.butt({ x: 200, y: 500 }, 0);
    run([], 2600);
    expect(balls.views()).toHaveLength(0);
    expect(log.kiwi).toBe(0);
  });
});

describe('mines and hives', () => {
  const run = (f: Fields, es: Animal[], from: number, to: number) => {
    for (let t = from; t <= to; t += 16) f.update(t, 16, es as unknown as Enemy[]);
  };

  it('a pufferfish waits, blows itself up when someone comes, then bursts', () => {
    const f = new Fields(scene, () => undefined, () => undefined, () => undefined);
    let burst = 0;
    const { lureMs, trip } = WEAPONS.pufferMine;
    f.addMine({ x: 0, y: 0 }, lureMs, trip, 0, () => burst++);
    const rat = animal('rat', 400);
    run(f, [rat], 0, 2000);
    expect(burst).toBe(0);
    rat.x = 60;
    run(f, [rat], 2000, 2000 + trip.fuseMs - 60);
    expect(burst).toBe(0);
    expect(f.views()[0].size).toBeGreaterThan(1);
    run(f, [rat], 2000 + trip.fuseMs - 60, 2000 + trip.fuseMs + 60);
    expect(burst).toBe(1);
    expect(f.views()).toHaveLength(0);
  });

  it('nobody comes: it bursts anyway in the end', () => {
    const f = new Fields(scene, () => undefined, () => undefined, () => undefined);
    let burst = 0;
    f.addMine({ x: 0, y: 0 }, WEAPONS.pufferMine.lureMs, WEAPONS.pufferMine.trip, 0, () => burst++);
    run(f, [], 0, WEAPONS.pufferMine.lureMs + WEAPONS.pufferMine.trip.fuseMs + 60);
    expect(burst).toBe(1);
  });

  it('a hive sends bees while someone is near', () => {
    const bees: unknown[] = [];
    const f = new Fields(scene, () => undefined, () => undefined, () => undefined, (_, to) => void bees.push(to));
    const { lureMs, bees: plan } = WEAPONS.beehive;
    const [near, far] = [animal('rat', 150), animal('rat', 900)];
    f.addStand('hive', { x: 0, y: 0 }, lureMs, 0, { bees: plan });
    run(f, [far], 0, 800);
    expect(bees).toHaveLength(0);
    run(f, [near, far], 800, lureMs + 50);
    expect(bees.length).toBeGreaterThan(4);
    expect(bees).not.toContain(far);
    expect(f.views()).toHaveLength(0);
  });
});
