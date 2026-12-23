import { describe, expect, it } from 'vitest';
import { FpsMonitor, loadQuality, saveQuality, MAX_PIXELS, pixelRatio, ResolutionScaler } from '../src/view/quality';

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

describe('pixelRatio', () => {
  it('stays within the pixel budget on a 4K window, and is sharp on smaller ones', () => {
    const r = pixelRatio(3840, 2160, 1, 1.5);
    expect(3840 * 2160 * r * r).toBeLessThanOrEqual(MAX_PIXELS * 1.001);
    expect(pixelRatio(1280, 720, 2, 1.5)).toBe(1.5);
    expect(pixelRatio(1280, 720, 1, 1.5)).toBe(1);
  });
});

describe('ResolutionScaler', () => {
  const run = (s: ResolutionScaler, fps: () => number, seconds: number) => {
    for (let t = 0; t < seconds * 1000; ) {
      const ms = 1000 / fps();
      s.push(ms);
      t += ms;
    }
  };
  it('leaves a fast machine alone', () => {
    const s = new ResolutionScaler();
    run(s, () => 60, 30);
    expect(s.scale).toBe(1);
  });
  it('goes down while that makes the game faster', () => {
    const s = new ResolutionScaler();
    run(s, () => 30 / (s.scale * s.scale), 40); // limited by pixels
    expect(s.scale).toBeLessThan(1);
  });
  it('goes back to sharp, for good, when the browser caps the frame rate', () => {
    const s = new ResolutionScaler();
    run(s, () => 30, 40);
    expect(s.scale).toBe(1);
  });
});

it('a browser capped at 30 fps does not count as too slow', () => {
  const m = new FpsMonitor();
  for (let i = 0; i < 600; i++) m.push(i % 2 ? 32 : 36);
  expect(m.tooSlow).toBe(false);
});
