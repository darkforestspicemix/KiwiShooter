import { describe, expect, it } from 'vitest';
import { BIGHOG, COAST, COAST_MIX, WEAPONS } from '../src/config/balance';
import { CHAPTERS, isLastChapter } from '../src/config/chapters';
import { TideCycle, angleGap, bighogWeights, isFrontalHit, reflectAngle, waterLine } from '../src/systems/coast';
import { newKindsInWave } from '../src/systems/behaviours';

describe('TideCycle', () => {
  const tide = () => {
    const t = new TideCycle(COAST);
    t.begin(1000);
    return t;
  };
  it('is out until the first tide, then warns before rising', () => {
    const t = tide();
    expect(t.state(1000 + COAST.firstTideMs - 1)).toBe('out');
    expect(t.state(1000 + COAST.firstTideMs)).toBe('warning');
    expect(t.level(1000 + COAST.firstTideMs + COAST.warnMs - 1)).toBe(0);
  });
  it('rises smoothly to 1, holds, falls back to 0', () => {
    const t = tide();
    const rise = 1000 + COAST.firstTideMs + COAST.warnMs;
    expect(t.state(rise)).toBe('rising');
    expect(t.level(rise + COAST.riseMs / 2)).toBeCloseTo(0.5);
    expect(t.level(rise + COAST.riseMs)).toBe(1);
    const fall = rise + COAST.riseMs + COAST.highMs;
    expect(t.state(fall)).toBe('falling');
    expect(t.level(fall + COAST.fallMs)).toBe(0);
    expect(t.state(fall + COAST.fallMs)).toBe('out');
  });
  it('repeats every tideEveryMs', () => {
    const t = tide();
    const first = 1000 + COAST.firstTideMs;
    expect(t.state(first + COAST.tideEveryMs)).toBe('warning');
    expect(t.level(first + COAST.tideEveryMs + COAST.warnMs + COAST.riseMs + 10)).toBe(1);
  });
  it('the water line rises from the bottom edge', () => {
    expect(waterLine(1600, 520, 0)).toBe(1600);
    expect(waterLine(1600, 520, 1)).toBe(1080);
  });
});

describe('spines', () => {
  const face = 0; // facing right (+x)
  const arc = (BIGHOG.frontArcDeg * Math.PI) / 180;
  it('a shot flying left into its face is frontal; from behind or the side is not', () => {
    expect(isFrontalHit(face, Math.PI, arc)).toBe(true); // coming at its face
    expect(isFrontalHit(face, 0, arc)).toBe(false); // from behind, travelling the same way it faces
    expect(isFrontalHit(face, Math.PI / 2, arc)).toBe(false); // from the side
    expect(isFrontalHit(face, Math.PI - 0.6, arc)).toBe(true); // ~34° off: still the face
    expect(isFrontalHit(face, Math.PI - 1, arc)).toBe(false); // ~57° off: past the ±45° arc
  });
  it('angleGap wraps around', () => {
    expect(angleGap(3.1, -3.1)).toBeCloseTo(2 * Math.PI - 6.2);
  });
});

describe('Giant Hedgehog', () => {
  it('only calls hedgehogs when allowed, rolls more from range', () => {
    expect(bighogWeights(300, false).call).toBe(0);
    expect(bighogWeights(300, true).call).toBeGreaterThan(0);
    expect(bighogWeights(400, false).roll).toBeGreaterThan(bighogWeights(100, false).roll);
  });
  it('rolling bounces: reflecting off a wall facing left turns rightward motion leftward', () => {
    expect(Math.cos(reflectAngle(0, Math.PI))).toBeCloseTo(-1);
    // Screen y points down: moving down-right (45°) off a floor (surface faces up, -90°) goes up-right.
    expect(Math.sin(reflectAngle(Math.PI / 4, -Math.PI / 2))).toBeCloseTo(-Math.SQRT1_2);
    expect(Math.cos(reflectAngle(Math.PI / 4, -Math.PI / 2))).toBeCloseTo(Math.SQRT1_2);
  });
});

describe('Coast chapter', () => {
  it('is chapter 3 and the last one, with the Pāua Disc and the Giant Hedgehog', () => {
    const c = CHAPTERS[2];
    expect(c.name).toBe('The Coast');
    expect(c.mainWeapon).toBe(WEAPONS.pauaDisc);
    expect(c.boss).toBe('bighog');
    expect(isLastChapter(2)).toBe(true);
    expect(isLastChapter(1)).toBe(false);
  });
  it('introduces hedgehogs on wave 11 with a hint', () => {
    const h = newKindsInWave(11, COAST_MIX).find((m) => m.kind === 'hedgehog');
    expect(h?.hint).toBeTruthy();
  });
  it('the Pāua Disc bounces', () => {
    expect(WEAPONS.pauaDisc.bounces).toBe(2);
  });
});
