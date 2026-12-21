import { describe, expect, it } from 'vitest';
import { Cooldown } from '../src/systems/cooldown';

describe('Cooldown', () => {
  it('is ready at start and blocks until the interval passes', () => {
    const c = new Cooldown(100);
    expect(c.tryUse(0)).toBe(true);
    expect(c.tryUse(50)).toBe(false);
    expect(c.tryUse(99)).toBe(false);
    expect(c.tryUse(100)).toBe(true);
  });
  it('reports progress from 0 to 1', () => {
    const c = new Cooldown(100);
    c.tryUse(0);
    expect(c.progress(0)).toBe(0);
    expect(c.progress(50)).toBeCloseTo(0.5);
    expect(c.progress(200)).toBe(1);
  });
});
