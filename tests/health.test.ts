import { describe, expect, it } from 'vitest';
import { Health } from '../src/systems/health';

describe('Health', () => {
  it('starts full', () => {
    const h = new Health(50);
    expect(h.current).toBe(50);
    expect(h.fraction).toBe(1);
    expect(h.isDead).toBe(false);
  });
  it('reports the killing blow exactly once', () => {
    const h = new Health(20);
    expect(h.damage(10)).toBe(false);
    expect(h.damage(15)).toBe(true);
    expect(h.current).toBe(0);
    expect(h.damage(5)).toBe(false);
  });
  it('heals up to max but not from death', () => {
    const h = new Health(20);
    h.damage(15);
    h.heal(100);
    expect(h.current).toBe(20);
    h.damage(20);
    h.heal(10);
    expect(h.isDead).toBe(true);
  });
  it('resets', () => {
    const h = new Health(20);
    h.damage(20);
    h.reset();
    expect(h.current).toBe(20);
  });
});

describe('Health.setMax', () => {
  it('raising the max heals by the same amount', () => {
    const h = new Health(100);
    h.damage(50);
    h.setMax(120);
    expect(h.max).toBe(120);
    expect(h.current).toBe(70);
  });
  it('lowering the max clamps current', () => {
    const h = new Health(100);
    h.setMax(60);
    expect(h.current).toBe(60);
  });
});
