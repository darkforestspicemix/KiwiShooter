import { describe, expect, it } from 'vitest';
import { FpsMonitor, loadQuality, saveQuality } from '../src/view/quality';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('quality setting', () => {
  it('defaults to high and remembers low', () => {
    const st = mem();
    expect(loadQuality(st)).toBe('high');
    saveQuality('low', st);
    expect(loadQuality(st)).toBe('low');
  });
});

describe('FpsMonitor', () => {
  it('is happy at 60 fps', () => {
    const m = new FpsMonitor();
    for (let i = 0; i < 600; i++) m.push(16.7);
    expect(m.tooSlow).toBe(false);
    expect(m.fps).toBeCloseTo(60, 0);
  });
  it('flags a sustained drop below 30 fps only after the grace period', () => {
    const m = new FpsMonitor(30, 5000);
    let t = 0;
    while (t < 3000) { m.push(50); t += 50; } // 20 fps for 3 s
    expect(m.tooSlow).toBe(false);
    while (t < 9000) { m.push(50); t += 50; }
    expect(m.tooSlow).toBe(true);
  });
  it('a short hitch does not count', () => {
    const m = new FpsMonitor(30, 5000);
    for (let i = 0; i < 300; i++) m.push(16.7);
    for (let i = 0; i < 20; i++) m.push(60); // ~1 s of stutter
    for (let i = 0; i < 300; i++) m.push(16.7);
    expect(m.tooSlow).toBe(false);
  });
  it('ignores huge single gaps (tab switches)', () => {
    const m = new FpsMonitor(30, 5000);
    m.push(10000);
    expect(m.tooSlow).toBe(false);
  });
});
