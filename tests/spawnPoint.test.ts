import { describe, expect, it } from 'vitest';
import { pickSpawnPoint } from '../src/systems/spawnPoint';
import { createRng } from '../src/systems/rng';

const area = { width: 2000, height: 1000, margin: 40 };

describe('pickSpawnPoint', () => {
  it('stays far from the point to avoid and inside the margins', () => {
    const rng = createRng(1);
    for (let i = 0; i < 100; i++) {
      const p = pickSpawnPoint(rng, area, { x: 1000, y: 500 }, 400, () => true)!;
      expect(Math.hypot(p.x - 1000, p.y - 500)).toBeGreaterThanOrEqual(400);
      expect(p.x).toBeGreaterThanOrEqual(40);
      expect(p.x).toBeLessThanOrEqual(1960);
    }
  });
  it('respects isFree', () => {
    const p = pickSpawnPoint(createRng(2), area, { x: 0, y: 0 }, 0, (pt) => pt.x > 1500)!;
    expect(p.x).toBeGreaterThan(1500);
  });
  it('returns null when nothing fits', () => {
    expect(pickSpawnPoint(createRng(3), area, { x: 0, y: 0 }, 0, () => false)).toBeNull();
  });
});
