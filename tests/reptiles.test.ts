import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/audio/sfx', () => ({ sfx: { play: () => undefined } }));

import { CROC, DESERT, DESERT_MIX, ENEMIES, MOST_AT_ONCE, SWAMP_MIX, WEAPONS } from '../src/config/balance';
import { CHAPTERS, kitOf } from '../src/config/chapters';
import type { Enemy } from '../src/entities/Enemy';
import { gentleMix } from '../src/systems/crawlers';
import { stormAt } from '../src/systems/hazards';
import { upgradeMainWeapon, upgradeSecondWeapon } from '../src/systems/upgrades';
import { Fields } from '../src/weapons/Fields';

const map = (id: string) => CHAPTERS.find((c) => c.id === id)!;

describe('the swamp and the desert', () => {
  it('bring three weapons of their own', () => {
    expect(map('swamp').mainWeapon).toBe(WEAPONS.blowgun);
    expect(kitOf(map('swamp'))).toMatchObject({ second: WEAPONS.flaxWhip, heavy: WEAPONS.mushroomPot });
    expect(map('desert').mainWeapon).toBe(WEAPONS.cactusGun);
    expect(kitOf(map('desert'))).toMatchObject({ second: WEAPONS.sandBlast, heavy: WEAPONS.sandVortex });
  });

  it('can be reached, and introduce one animal at a time', () => {
    const swamp = CHAPTERS.indexOf(map('swamp'));
    const desert = CHAPTERS.indexOf(map('desert'));
    expect(CHAPTERS[0].next).toContain(swamp);
    expect(CHAPTERS.filter((c) => c.next.includes(desert)).length).toBeGreaterThan(1);
    for (const mix of [SWAMP_MIX, DESERT_MIX]) {
      const first = mix.filter((m) => !['rat', 'hedgehog'].includes(m.kind)).map((m) => m.fromWave);
      expect(new Set(first).size).toBe(3);
    }
    expect(MOST_AT_ONCE.viper).toBeLessThan(6);
  });

  it('keep scorpions away from those who switched spiders off, but not snakes', () => {
    const kinds = gentleMix(DESERT_MIX, false).map((m) => m.kind);
    expect(kinds).not.toContain('scorpion');
    expect(kinds).toContain('rattler');
  });

  it('take the upgrades to their weapons too', () => {
    const dart = upgradeMainWeapon(WEAPONS.blowgun, ['mainDamage']);
    expect(dart.damage / WEAPONS.blowgun.damage).toBeCloseTo(dart.burnDamage! / WEAPONS.blowgun.burnDamage);
    expect(dart.venom).toBe(3);
    expect(upgradeSecondWeapon(WEAPONS.flaxWhip, ['scatterPellets']).parry).toBe(true);
  });

  it('let a tree hold the crocodile longer than a snap takes to aim', () => {
    expect(CROC.stuckMs).toBeGreaterThan(CROC.snapAimMs * 2);
  });
});

describe('a sandstorm', () => {
  const c = DESERT.storm;

  it('warns first, blows, and dies down', () => {
    expect(stormAt(-1, c).state).toBe('calm');
    expect(stormAt(c.warnMs / 2, c).state).toBe('warning');
    expect(stormAt(c.warnMs / 2, c).level).toBeLessThan(0.15);
    expect(stormAt(c.warnMs + c.blowMs / 2, c)).toEqual({ state: 'blowing', level: 1 });
    expect(stormAt(c.warnMs + c.blowMs + 1, c).state).toBe('over');
  });

  it('warns longer on the easier levels, and is over before the next', () => {
    expect(stormAt(c.warnMs * 1.2, c, 1.5).state).toBe('warning');
    expect(c.warnMs * 1.5 + c.blowMs).toBeLessThan(c.everyMs);
  });
});

describe('clouds and whirls', () => {
  const image = () => {
    const o: Record<string, unknown> = { width: 128, alpha: 0, destroy: () => undefined };
    for (const k of ['setTint', 'setDepth', 'setAlpha', 'setScale', 'setRotation']) o[k] = () => o;
    return o;
  };
  const scene = { add: { image } } as never;
  const animal = (kind: keyof typeof ENEMIES, x: number) => {
    const e = { active: true, untargetable: false, x, y: 0, stats: ENEMIES[kind], chilled: 0, chill: () => e.chilled++, drag: (dx: number, dy: number) => ((e.x += dx), (e.y += dy)) };
    return e;
  };
  const run = (f: Fields, es: ReturnType<typeof animal>[], ms: number) => {
    for (let t = 0; t <= ms; t += 16) f.update(t, 16, es as unknown as Enemy[]);
  };

  it('a cloud hurts and slows who stands in it, and then is gone', () => {
    const hits: unknown[] = [];
    const f = new Fields(scene, (e) => hits.push(e), () => undefined, () => undefined);
    const [inside, outside] = [animal('basilisk', 40), animal('basilisk', 400)];
    f.addCloud({ x: 0, y: 0 }, 120, WEAPONS.mushroomPot.cloud, 0);
    run(f, [inside, outside], 4200);
    expect(hits.length).toBeGreaterThan(7);
    expect(hits).not.toContain(outside);
    expect(inside.chilled).toBe(hits.length);
    const n = hits.length;
    run(f, [inside], 1000);
    expect(hits.length).toBe(n);
  });

  it('a whirl drags the light ones in, hardly moves a boss, and shows only while it turns', () => {
    const f = new Fields(scene, () => undefined, () => undefined, () => undefined);
    const [snake, boss] = [animal('rattler', 180), animal('cobra', 180)];
    f.addVortex({ x: 0, y: 0 }, 2300, WEAPONS.sandVortex.pull, 0);
    expect(f.views()).toHaveLength(1);
    run(f, [snake, boss], 2350);
    expect(snake.x).toBeLessThan(40);
    expect(boss.x).toBeGreaterThan(120);
    expect(f.views()).toHaveLength(0);
  });
});
