import { describe, expect, it } from 'vitest';
import { ChargeMeter, Dash, dashDirection } from '../src/systems/abilities';

describe('ChargeMeter', () => {
  it('fills, caps and reports fraction', () => {
    const m = new ChargeMeter(100);
    m.add(30);
    expect(m.fraction).toBeCloseTo(0.3);
    m.add(500);
    expect(m.value).toBe(100);
    expect(m.isFull).toBe(true);
  });
  it('ignores negative amounts', () => {
    const m = new ChargeMeter(100);
    m.add(-10);
    expect(m.value).toBe(0);
  });
  it('can only be spent when full, and empties when spent', () => {
    const m = new ChargeMeter(100);
    m.add(99);
    expect(m.consume()).toBe(false);
    expect(m.value).toBe(99);
    m.add(1);
    expect(m.consume()).toBe(true);
    expect(m.value).toBe(0);
  });
});

describe('Dash', () => {
  const o = { x: 0, y: 0 };
  it('ends once it has covered its distance', () => {
    const d = new Dash(140, 400, 1000);
    expect(d.tryStart(0, o, { x: 1, y: 0 })).toBe(true);
    d.travelled({ x: 100, y: 0 });
    expect(d.isActive(50)).toBe(true);
    d.travelled({ x: 140, y: 0 });
    expect(d.isActive(60)).toBe(false);
  });
  it('ends at the time cap if blocked', () => {
    const d = new Dash(140, 400, 1000);
    d.tryStart(0, o, { x: 1, y: 0 });
    d.travelled({ x: 10, y: 0 });
    expect(d.isActive(399)).toBe(true);
    expect(d.isActive(400)).toBe(false);
  });
  it('respects the cooldown and keeps the old direction when refused', () => {
    const d = new Dash(140, 400, 1000);
    d.tryStart(0, o, { x: 1, y: 0 });
    expect(d.tryStart(500, o, { x: 0, y: 1 })).toBe(false);
    expect(d.direction).toEqual({ x: 1, y: 0 });
    expect(d.tryStart(1000, o, { x: 0, y: 1 })).toBe(true);
    expect(d.direction).toEqual({ x: 0, y: 1 });
  });
});

describe('dashDirection', () => {
  it('follows movement, normalised', () => {
    const d = dashDirection({ x: 3, y: 4 }, 0);
    expect(d.x).toBeCloseTo(0.6);
    expect(d.y).toBeCloseTo(0.8);
  });
  it('falls back to the aim when standing still', () => {
    const d = dashDirection({ x: 0, y: 0 }, Math.PI / 2);
    expect(d.x).toBeCloseTo(0);
    expect(d.y).toBeCloseTo(1);
  });
});
