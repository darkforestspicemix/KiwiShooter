import { describe, expect, it } from 'vitest';
import { bodyScale, motion, walkAmount, walkPhase } from '../src/view3d/anim';

describe('walk cycle', () => {
  it('does not advance when standing still and advances faster when running', () => {
    expect(walkPhase(1, 0, 16)).toBe(1);
    expect(walkPhase(0, 8, 16)).toBeGreaterThan(walkPhase(0, 4, 16));
  });
  it('walk amount is clamped to 0..1', () => {
    expect(walkAmount(0)).toBe(0);
    expect(walkAmount(3.5)).toBeCloseTo(0.5);
    expect(walkAmount(99)).toBe(1);
  });
});

describe('bodyScale', () => {
  it('crouch: lower and wider; lunge: longer and lower; rearing: taller', () => {
    expect(bodyScale(0.85, 1.15)).toEqual({ length: 0.85, height: 0.85, width: 1.15 });
    expect(bodyScale(1.1, 0.9)).toEqual({ length: 1.1, height: 0.9, width: 0.9 });
    expect(bodyScale(1.12, 1.12)).toEqual({ length: 1.12, height: 1.12, width: 1.12 });
  });
});

describe('motion', () => {
  it('speed and heading from two positions', () => {
    const m = motion({ x: 0, z: 0 }, { x: 3, z: 0 }, 1000);
    expect(m.speed).toBeCloseTo(3);
    expect(m.heading).toBeCloseTo(0);
    expect(motion({ x: 0, z: 0 }, { x: 0, z: -2 }, 500).heading).toBeCloseTo(Math.PI / 2);
    expect(motion(undefined, { x: 1, z: 1 }, 16).speed).toBe(0);
  });
});
