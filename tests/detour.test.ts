import { describe, expect, it } from 'vitest';
import { Detour } from '../src/systems/detour';

const SWEEP = 1;
const make = () => new Detour(500, SWEEP, 12, () => 0.9); // rng 0.9 → first side is -1
const at = (x: number) => ({ x, y: 0 });

describe('Detour', () => {
  it('goes straight when nothing is in the way', () => {
    expect(make().offset(0, at(0), false)).toBe(0);
  });

  it('slides sideways for holdMs after a bump, then goes straight again', () => {
    const d = make();
    d.blocked(5000);
    expect(d.offset(5000, at(0), false)).toBe(-SWEEP);
    expect(d.offset(5499, at(0), false)).toBe(-SWEEP);
    expect(d.offset(5500, at(0), false)).toBe(0);
  });

  it('keeps sliding the same way along a long obstacle while making progress', () => {
    const d = make();
    let t = 5000;
    const sides = [];
    for (let i = 0; i < 6; i++, t += 510) {
      d.blocked(t);
      sides.push(Math.sign(d.offset(t, at(i * 40), false))); // 40 px per slide
    }
    expect(sides).toEqual([-1, -1, -1, -1, -1, -1]);
  });

  it('switches side when a slide went nowhere', () => {
    const d = make();
    d.blocked(5000);
    expect(d.offset(5000, at(100), false)).toBe(-SWEEP);
    d.blocked(5510);
    expect(d.offset(5510, at(105), false)).toBe(SWEEP); // only 5 px: boxed in
  });

  it('switches at once when the slide runs into the map edge, without flip-flopping', () => {
    const d = make();
    d.blocked(5000);
    expect(d.offset(5000, at(0), false)).toBe(-SWEEP);
    expect(d.offset(5100, at(20), true)).toBe(SWEEP);
    expect(d.offset(5150, at(20), true)).toBe(SWEEP);
  });

  it('picks a fresh side for a new obstacle much later', () => {
    let calls = 0;
    const d = new Detour(500, SWEEP, 12, () => (calls++ === 0 ? 0.9 : 0.1));
    d.blocked(1000);
    expect(d.offset(1000, at(0), false)).toBe(-SWEEP);
    d.blocked(9000);
    expect(d.offset(9000, at(0), false)).toBe(SWEEP);
  });
});
