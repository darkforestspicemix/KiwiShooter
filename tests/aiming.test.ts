import { describe, expect, it } from 'vitest';
import { clampToRange, cycleSlot, pelletAngles, withinRadius } from '../src/systems/aiming';

describe('pelletAngles', () => {
  it('fans several pellets evenly and symmetrically', () => {
    const a = pelletAngles(1, 5, 0.4, () => 0.5);
    expect(a).toHaveLength(5);
    expect(a[0]).toBeCloseTo(0.8);
    expect(a[2]).toBeCloseTo(1);
    expect(a[4]).toBeCloseTo(1.2);
  });
  it('jitters a single pellet within the spread', () => {
    expect(pelletAngles(0, 1, 0.2, () => 0)[0]).toBeCloseTo(-0.1);
    expect(pelletAngles(0, 1, 0.2, () => 0.5)[0]).toBeCloseTo(0);
  });
  it('handles zero pellets', () => {
    expect(pelletAngles(0, 0, 1, Math.random)).toEqual([]);
  });
});

describe('clampToRange', () => {
  const o = { x: 0, y: 0 };
  it('leaves targets inside the range alone', () => {
    expect(clampToRange(o, { x: 100, y: 0 }, 50, 200)).toEqual({ x: 100, y: 0 });
  });
  it('pulls far targets in to max range', () => {
    const p = clampToRange(o, { x: 300, y: 400 }, 50, 200);
    expect(p.x).toBeCloseTo(120);
    expect(p.y).toBeCloseTo(160);
  });
  it('pushes near targets out to min range', () => {
    const p = clampToRange(o, { x: 0, y: -10 }, 50, 200);
    expect(p.x).toBeCloseTo(0);
    expect(p.y).toBeCloseTo(-50);
  });
  it('copes with aiming at the origin', () => {
    expect(clampToRange(o, o, 50, 200)).toEqual({ x: 50, y: 0 });
  });
});

describe('withinRadius', () => {
  it('includes the edge and excludes outside points', () => {
    const pts = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10.1, y: 0 }, { x: 6, y: 8 }];
    expect(withinRadius(pts, { x: 0, y: 0 }, 10)).toEqual([0, 1, 3]);
  });
});

describe('cycleSlot', () => {
  it('wraps both ways', () => {
    expect(cycleSlot(2, 1, 3)).toBe(0);
    expect(cycleSlot(0, -1, 3)).toBe(2);
    expect(cycleSlot(1, 120, 3)).toBe(2);
    expect(cycleSlot(1, 0, 3)).toBe(1);
  });
});
