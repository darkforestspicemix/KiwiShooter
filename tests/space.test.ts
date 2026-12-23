import { describe, expect, it } from 'vitest';
import { LIBRARY } from '../src/audio/library';
import { pickVersion, place } from '../src/audio/space';

const kiwi = { x: 1000, y: 800 };

describe('placing sounds', () => {
  it('right on the screen is to the right; down the screen is behind', () => {
    expect(place(kiwi, { x: 1400, y: 800 }).x).toBeGreaterThan(0);
    expect(place(kiwi, { x: 600, y: 800 }).x).toBeLessThan(0);
    expect(place(kiwi, { x: 1000, y: 1300 }).z).toBeGreaterThan(0);
    expect(place(kiwi, { x: 1000, y: 400 }).z).toBeLessThan(0);
  });
  it("the kiwi's own sounds come from straight ahead", () => {
    const p = place(kiwi, kiwi);
    expect(p.x).toBe(0);
    expect(p.z).toBeLessThan(0);
  });
  it('far sounds are duller and more echo', () => {
    const near = place(kiwi, { x: 1050, y: 800 });
    const far = place(kiwi, { x: 2200, y: 800 });
    expect(far.cutoffHz).toBeLessThan(near.cutoffHz / 3);
    expect(far.send).toBeGreaterThan(near.send);
  });
});

describe('versions', () => {
  it('never repeats one straight away, and uses them all', () => {
    let last: number | undefined;
    const seen = new Set<number>();
    for (let i = 0; i < 300; i++) {
      const v = pickVersion(4, last, (i * 0.618) % 1);
      expect(v).not.toBe(last);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(4);
      seen.add((last = v));
    }
    expect(seen.size).toBe(4);
  });
  it('a sound with one version always plays it', () => expect(pickVersion(1, 0, 0.99)).toBe(0));
});

it('every sound in the library has its files', () => {
  const files = Object.keys(import.meta.glob('../public/audio/*.mp3'));
  for (const [name, count] of Object.entries(LIBRARY))
    for (let i = 1; i <= count; i++) expect(files).toContain(`../public/audio/${count === 1 ? name : `${name}-${i}`}.mp3`);
});
