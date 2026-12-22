import { describe, expect, it } from 'vitest';
import { ring, scatter, waveHeight } from '../src/view3d/placement';
import { createRng } from '../src/systems/rng';

const area = { x0: 0, z0: 0, x1: 100, z1: 60 };

describe('scatter', () => {
  it('keeps away from blockers, the clear zone and each other, inside the area', () => {
    const blockers = [{ x: 50, z: 30, r: 10 }, { x: 20, z: 20, r: 5 }];
    const pts = scatter(80, createRng(1), area, blockers, 2, { x: 80, z: 40, r: 12 });
    expect(pts.length).toBeGreaterThan(40);
    for (const p of pts) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(100);
      for (const b of blockers) expect(Math.hypot(p.x - b.x, p.z - b.z)).toBeGreaterThanOrEqual(b.r + 2);
      expect(Math.hypot(p.x - 80, p.z - 40)).toBeGreaterThanOrEqual(12);
      for (const q of pts) if (q !== p) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(2);
    }
  });
  it('is the same for the same seed', () => {
    expect(scatter(20, createRng(5), area, [], 3)).toEqual(scatter(20, createRng(5), area, [], 3));
  });
});

describe('ring', () => {
  it('only puts points outside the arena, within the band', () => {
    for (const p of ring(createRng(2), 100, 60, 2, 10, 4)) {
      const outside = p.x < 0 || p.x > 100 || p.z < 0 || p.z > 60;
      expect(outside).toBe(true);
    }
  });
  it('can leave a side open (the sea side of the coast)', () => {
    const pts = ring(createRng(3), 100, 60, 2, 10, 4, { north: true, south: false, west: true, east: true });
    expect(pts.some((p) => p.z > 60 && p.x > 0 && p.x < 100)).toBe(false);
  });
});

describe('waveHeight', () => {
  it('stays within its amplitude and moves over time', () => {
    for (let i = 0; i < 200; i++) expect(Math.abs(waveHeight(i * 1.3, i * 0.7, i * 37))).toBeLessThanOrEqual(0.12 + 1e-9);
    expect(waveHeight(3, 4, 0)).not.toBeCloseTo(waveHeight(3, 4, 900));
  });
});
