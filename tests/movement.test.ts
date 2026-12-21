import { describe, expect, it } from 'vitest';
import { aimAngle, velocityFromKeys } from '../src/systems/movement';

const none = { up: false, down: false, left: false, right: false };

describe('velocityFromKeys', () => {
  it('is zero with no keys', () => {
    expect(velocityFromKeys(none, 200)).toEqual({ x: 0, y: 0 });
  });
  it('moves right at full speed', () => {
    expect(velocityFromKeys({ ...none, right: true }, 200)).toEqual({ x: 200, y: 0 });
  });
  it('normalises diagonals', () => {
    const v = velocityFromKeys({ ...none, up: true, right: true }, 200);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(200);
    expect(v.x).toBeGreaterThan(0);
    expect(v.y).toBeLessThan(0);
  });
  it('cancels opposite keys', () => {
    expect(velocityFromKeys({ ...none, left: true, right: true }, 200)).toEqual({ x: 0, y: 0 });
  });
});

describe('aimAngle', () => {
  it('points right at 0', () => {
    expect(aimAngle({ x: 0, y: 0 }, { x: 10, y: 0 })).toBe(0);
  });
  it('points down at +90°', () => {
    expect(aimAngle({ x: 0, y: 0 }, { x: 0, y: 10 })).toBeCloseTo(Math.PI / 2);
  });
});
