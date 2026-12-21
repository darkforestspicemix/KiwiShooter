import { describe, expect, it } from 'vitest';
import { PICKUPS } from '../src/config/balance';
import { PickupDirector, PowerSlot, pickPickupKind } from '../src/systems/pickups';
import { createRng } from '../src/systems/rng';
import { steerToward } from '../src/systems/aiming';

const share = (hp: number) => {
  const rng = createRng(11);
  const c = { honey: 0, feather: 0, crate: 0 };
  const n = 20000;
  for (let i = 0; i < n; i++) c[pickPickupKind(hp, PICKUPS, rng)]++;
  return { honey: c.honey / n, feather: c.feather / n, crate: c.crate / n };
};

describe('pickPickupKind', () => {
  it('drops a crate about 1 time in 5 at good health', () => {
    expect(share(1).crate).toBeCloseTo(0.2, 1);
  });
  it('drops honey more often when health is low', () => {
    expect(share(0.3).honey).toBeGreaterThan(share(1).honey * 1.4);
  });
});

describe('PickupDirector', () => {
  it('waits for the first delay, then spawns every 25-35 s', () => {
    const d = new PickupDirector(PICKUPS, createRng(1));
    d.start(0);
    expect(d.update(PICKUPS.firstDelayMs - 1, 0, 1)).toBeNull();
    expect(d.update(PICKUPS.firstDelayMs, 0, 1)).not.toBeNull();
    const times: number[] = [];
    for (let t = PICKUPS.firstDelayMs + 1; t < 400_000; t += 100) if (d.update(t, 0, 1)) times.push(t);
    const gaps = times.slice(1).map((t, i) => t - times[i]);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(PICKUPS.spawnMinMs);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(PICKUPS.spawnMaxMs + 100);
  });
  it('skips its turn while the map is full', () => {
    const d = new PickupDirector(PICKUPS, createRng(1));
    d.start(0);
    expect(d.update(PICKUPS.firstDelayMs, PICKUPS.maxOnMap, 1)).toBeNull();
    expect(d.update(PICKUPS.firstDelayMs + 1000, 0, 1)).toBeNull(); // not queued: waits for the next turn
  });
});

describe('PowerSlot', () => {
  it('selects itself, then returns to the previous slot when it runs out', () => {
    const p = new PowerSlot<string>(3);
    expect(p.grant('boomerang', 1000, 15000, 1)).toBe(3);
    expect(p.remaining(6000)).toBe(10000);
    expect(p.update(15999, 3)).toEqual({ slot: 3, expired: null });
    expect(p.update(16000, 3)).toEqual({ slot: 1, expired: 'boomerang' });
    expect(p.item).toBeNull();
    expect(p.remaining(16000)).toBe(0);
  });
  it('leaves the player where they are if they switched away before it ran out', () => {
    const p = new PowerSlot<string>(3);
    p.grant('hail', 0, 1000, 0);
    expect(p.update(1000, 2)).toEqual({ slot: 2, expired: 'hail' });
  });
  it('a second crate refreshes the time and keeps the original slot to return to', () => {
    const p = new PowerSlot<string>(3);
    p.grant('hail', 0, 1000, 2);
    p.grant('huhu', 500, 1000, 3);
    expect(p.update(1499, 3).slot).toBe(3);
    expect(p.update(1500, 3)).toEqual({ slot: 2, expired: 'huhu' });
  });
});

describe('steerToward', () => {
  it('turns by at most the limit, the short way round', () => {
    expect(steerToward(0, 1, 0.25)).toBeCloseTo(0.25);
    expect(steerToward(0, -1, 0.25)).toBeCloseTo(-0.25);
    expect(steerToward(3, -3, 0.1)).toBeCloseTo(3.1); // across ±PI
  });
  it('snaps when within the limit', () => {
    expect(steerToward(0, 0.1, 0.25)).toBe(0.1);
  });
});
