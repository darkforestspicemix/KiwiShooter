import { describe, expect, it } from 'vitest';
import { MATRIARCH, WINTER_MIX, BUSH_MIX, WEAPONS } from '../src/config/balance';
import { CHAPTERS } from '../src/config/chapters';
import { BossBrain, weightedPick } from '../src/systems/boss';
import { inEllipse, matriarchWeights, slide } from '../src/systems/terrain';
import { newKindsInWave } from '../src/systems/behaviours';
import { createRng } from '../src/systems/rng';

describe('ice', () => {
  it('ellipse containment', () => {
    const e = { x: 100, y: 100, rx: 50, ry: 20 };
    expect(inEllipse({ x: 100, y: 100 }, e)).toBe(true);
    expect(inEllipse({ x: 150, y: 100 }, e)).toBe(true);
    expect(inEllipse({ x: 100, y: 121 }, e)).toBe(false);
  });
  it('slide eases toward the target, faster with more grip, never overshooting', () => {
    const v = slide({ x: 0, y: 0 }, { x: 200, y: 0 }, 2.2, 100);
    expect(v.x).toBeGreaterThan(0);
    expect(v.x).toBeLessThan(200);
    expect(slide({ x: 0, y: 0 }, { x: 200, y: 0 }, 10, 100).x).toBeGreaterThan(v.x);
    expect(slide({ x: 0, y: 0 }, { x: 200, y: 0 }, 2.2, 100000).x).toBeCloseTo(200);
  });
  it('is frame-rate independent: two 50 ms steps equal one 100 ms step', () => {
    const one = slide({ x: 0, y: 0 }, { x: 200, y: 0 }, 2.2, 100);
    const two = slide(slide({ x: 0, y: 0 }, { x: 200, y: 0 }, 2.2, 50), { x: 200, y: 0 }, 2.2, 50);
    expect(two.x).toBeCloseTo(one.x);
  });
});

describe('Winter Alps chapter', () => {
  it('is chapter 2, with the Frost Flinger and the Stoat Warlord', () => {
    const w = CHAPTERS[1];
    expect(w.name).toBe('Winter Alps');
    expect(w.mainWeapon).toBe(WEAPONS.frostFlinger);
    expect(w.boss).toBe('matriarch');
    expect(w.mix).toBe(WINTER_MIX);
    expect(CHAPTERS[0].mix).toBe(BUSH_MIX);
  });
  it('introduces stoats on its first wave, with a hint', () => {
    const fresh = newKindsInWave(6, WINTER_MIX);
    expect(fresh.map((m) => m.kind)).toContain('stoat');
    expect(fresh.find((m) => m.kind === 'stoat')!.hint).toBeTruthy();
  });
  it('the Frost Flinger slows what it hits', () => {
    expect(WEAPONS.frostFlinger.slowMul).toBeLessThan(1);
    expect(WEAPONS.frostFlinger.slowMs).toBeGreaterThan(0);
  });
});

describe('Stoat Warlord attack choice', () => {
  const pick = (d: number, canSummon: boolean) => {
    const rng = createRng(4);
    const c = { burrow: 0, lunge: 0, pack: 0 };
    for (let i = 0; i < 3000; i++) c[weightedPick(matriarchWeights(d, canSummon, MATRIARCH.lungeMaxRange), null, rng, 'burrow')]++;
    return c;
  };
  it('mostly burrows from range and lunges up close', () => {
    expect(pick(600, false).burrow).toBeGreaterThan(pick(600, false).lunge * 5);
    expect(pick(200, false).lunge).toBeGreaterThan(pick(200, false).burrow);
  });
  it('only calls the pack when allowed', () => {
    expect(pick(300, false).pack).toBe(0);
    expect(pick(300, true).pack).toBeGreaterThan(0);
  });
  it('runs through the generic boss brain with its own timings', () => {
    const b = new BossBrain(MATRIARCH, (ctx, last, rng) => weightedPick(matriarchWeights(ctx.distance, ctx.canSummon, MATRIARCH.lungeMaxRange), last, rng, 'burrow'));
    b.reset(0);
    expect(b.update(MATRIARCH.roamMs, { distance: 600, canSummon: false }, () => 0)).toBe('windup');
    expect(b.attack).toBe('burrow');
    expect(b.update(MATRIARCH.roamMs + MATRIARCH.windupMs.burrow, { distance: 600, canSummon: false }, () => 0)).toBe('act');
  });
});
