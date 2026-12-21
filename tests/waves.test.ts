import { describe, expect, it } from 'vitest';
import { WAVES } from '../src/config/balance';
import { WaveManager, waveSpec, type WaveSpec } from '../src/systems/waves';

describe('waveSpec', () => {
  it('starts gentle', () => {
    const s = waveSpec(1);
    expect(s.count).toBe(WAVES.baseCount);
    expect(s.packSize).toBe(1);
    expect(s.speedMul).toBe(1);
    expect(s.healthMul).toBe(1);
  });
  it('never gets easier from one wave to the next', () => {
    for (let w = 1; w < 30; w++) {
      const a = waveSpec(w);
      const b = waveSpec(w + 1);
      expect(b.count).toBeGreaterThan(a.count);
      expect(b.spawnIntervalMs).toBeLessThanOrEqual(a.spawnIntervalMs);
      expect(b.packSize).toBeGreaterThanOrEqual(a.packSize);
      expect(b.maxAlive).toBeGreaterThanOrEqual(a.maxAlive);
      expect(b.speedMul).toBeGreaterThanOrEqual(a.speedMul);
      expect(b.healthMul).toBeGreaterThanOrEqual(a.healthMul);
    }
  });
  it('respects the caps', () => {
    const s = waveSpec(100);
    expect(s.spawnIntervalMs).toBe(WAVES.minSpawnIntervalMs);
    expect(s.packSize).toBe(WAVES.maxPackSize);
    expect(s.maxAlive).toBe(WAVES.maxAliveCap);
    expect(s.speedMul).toBe(WAVES.maxSpeedMul);
  });
  it('raises health in steps, keeping waves 1-3 at base', () => {
    expect([1, 2, 3].map((w) => waveSpec(w).healthMul)).toEqual([1, 1, 1]);
    expect(waveSpec(4).healthMul).toBeGreaterThan(1);
  });
});

/** Fake world: spawned enemies are just a counter that the test kills off. */
function harness(spawnLimit = Infinity) {
  const world = { alive: 0, spawnedPacks: [] as number[] };
  const wm = new WaveManager({
    spawnPack: (size: number, _spec: WaveSpec) => {
      const n = Math.min(size, spawnLimit);
      world.alive += n;
      world.spawnedPacks.push(n);
      return n;
    },
    aliveCount: () => world.alive,
  });
  return { wm, world };
}

describe('WaveManager', () => {
  it('waits for the first delay, then starts wave 1', () => {
    const { wm } = harness();
    wm.start(0);
    expect(wm.update(WAVES.firstDelayMs - 1)).toEqual([]);
    expect(wm.update(WAVES.firstDelayMs)).toEqual([{ type: 'waveStarted', wave: 1 }]);
    expect(wm.state).toBe('active');
  });

  it('spawns exactly the wave count, then clears when all are dead', () => {
    const { wm, world } = harness();
    wm.start(0);
    let t = WAVES.firstDelayMs;
    const events = [];
    // Nobody dies: after plenty of time, the whole wave is on the map and the wave is still running.
    for (let i = 0; i < 400; i++, t += 100) events.push(...wm.update(t));
    expect(world.alive).toBe(waveSpec(1).count);
    expect(wm.remaining).toBe(waveSpec(1).count);
    expect(events).toEqual([{ type: 'waveStarted', wave: 1 }]);

    world.alive = 0;
    expect(wm.update(t)).toEqual([{ type: 'waveCleared', wave: 1 }]);
    expect(wm.state).toBe('intermission');
    expect(wm.timeToNextWave(t)).toBe(WAVES.intermissionMs);
    expect(wm.update(t + WAVES.intermissionMs)).toEqual([{ type: 'waveStarted', wave: 2 }]);
  });

  it('never exceeds maxAlive, and later waves still finish', () => {
    const { wm, world } = harness();
    wm.start(0);
    let t = 0;
    while (wm.wave < 8) {
      t += 50;
      for (const ev of wm.update(t)) if (ev.type === 'waveCleared') t += WAVES.intermissionMs;
      if (wm.spec) expect(world.alive).toBeLessThanOrEqual(wm.spec.maxAlive);
      if (world.alive > 0 && t % 300 === 0) world.alive--; // the player kills one now and then
      expect(t).toBeLessThan(10_000_000); // guard against a stuck wave
    }
  });

  it('retries quickly when a pack cannot be placed', () => {
    const { wm, world } = harness(0);
    wm.start(0);
    wm.update(WAVES.firstDelayMs);
    expect(world.spawnedPacks).toEqual([0]);
    wm.update(WAVES.firstDelayMs + 250);
    expect(world.spawnedPacks).toEqual([0, 0]);
  });
});

describe('recordBest', () => {
  it('stores only improvements', async () => {
    const { recordBest } = await import('../src/systems/bestScore');
    const mem = new Map<string, string>();
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    expect(recordBest(100, storage)).toEqual({ best: 100, newBest: true });
    expect(recordBest(50, storage)).toEqual({ best: 100, newBest: false });
    expect(recordBest(100, storage)).toEqual({ best: 100, newBest: false });
    expect(recordBest(150, storage)).toEqual({ best: 150, newBest: true });
  });
  it('survives blocked storage', async () => {
    const { recordBest } = await import('../src/systems/bestScore');
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => {} };
    expect(recordBest(10, broken)).toEqual({ best: 10, newBest: false });
  });
});
