import { describe, expect, it } from 'vitest';
import { ENEMY_MIX, type LungeConfig } from '../src/config/balance';
import { Lunge, lungeDistance, mixWeights, newKindsInWave, pickEnemyKind, rangeIntent } from '../src/systems/behaviours';
import { createRng } from '../src/systems/rng';

const cfg: LungeConfig = { triggerRange: 200, windupMs: 400, lungeMs: 300, overshootPx: 50, maxLungePx: 300, recoverMs: 500, cooldownMs: 1000 };

describe('Lunge', () => {
  it('does not attack right after spawning', () => {
    const l = new Lunge(cfg);
    l.reset(0);
    expect(l.update(100, 50)).toBeNull();
    expect(l.state).toBe('chase');
    expect(l.update(500, 50)).toBe('windup'); // half a cooldown later
  });

  it('only winds up when the target is in range', () => {
    const l = new Lunge(cfg);
    l.reset(0);
    expect(l.update(2000, 201)).toBeNull();
    expect(l.update(2000, 200)).toBe('windup');
  });

  it('runs the full cycle with the configured timings', () => {
    const l = new Lunge(cfg);
    l.reset(0);
    l.update(1000, 0); // windup until 1400
    expect(l.update(1399, 0)).toBeNull();
    expect(l.update(1400, 0)).toBe('lunge'); // until 1700
    expect(l.update(1700, 0)).toBe('recover'); // until 2200
    expect(l.update(2200, 0)).toBe('chase'); // next ready at 3200
    expect(l.update(3199, 0)).toBeNull();
    expect(l.update(3200, 0)).toBe('windup');
  });

  it('can be interrupted into a custom-length recovery', () => {
    const l = new Lunge(cfg);
    l.reset(0);
    l.update(1000, 0);
    l.update(1400, 0); // lunging
    l.interrupt(1450, 2000);
    expect(l.state).toBe('recover');
    expect(l.update(3449, 0)).toBeNull();
    expect(l.update(3450, 0)).toBe('chase');
  });

  it('ends a lunge early when it has covered its distance', () => {
    const l = new Lunge(cfg);
    l.reset(0);
    l.update(1000, 0);
    l.update(1400, 0);
    l.endLunge(1500);
    expect(l.state).toBe('recover');
    expect(l.update(2000, 0)).toBe('chase');
  });

  it('ignores interrupts while just chasing', () => {
    const l = new Lunge(cfg);
    l.reset(0);
    l.interrupt(100);
    expect(l.state).toBe('chase');
  });
});

describe('lungeDistance', () => {
  it('overshoots the target but respects the cap', () => {
    expect(lungeDistance(200, 70, 320)).toBe(270);
    expect(lungeDistance(300, 70, 320)).toBe(320);
    expect(lungeDistance(-5, 70, 320)).toBe(70);
  });
});

describe('rangeIntent', () => {
  it('approaches, holds and retreats', () => {
    expect(rangeIntent(500, 260, 400)).toBe('approach');
    expect(rangeIntent(300, 260, 400)).toBe('hold');
    expect(rangeIntent(260, 260, 400)).toBe('hold');
    expect(rangeIntent(100, 260, 400)).toBe('retreat');
  });
});

describe('enemy mix', () => {
  it('only has rats in wave 1', () => {
    const rng = createRng(1);
    for (let i = 0; i < 200; i++) expect(pickEnemyKind(1, rng, ENEMY_MIX)).toBe('rat');
  });

  it('unlocks each predator at its wave and never before', () => {
    for (const m of ENEMY_MIX) {
      const before = mixWeights(m.fromWave - 1, ENEMY_MIX).find((w) => w.kind === m.kind)!;
      const at = mixWeights(m.fromWave, ENEMY_MIX).find((w) => w.kind === m.kind)!;
      expect(before.weight).toBe(0);
      expect(at.weight).toBeGreaterThan(0);
    }
  });

  it('picks roughly in proportion to the weights', () => {
    const rng = createRng(7);
    const wave = 6;
    const weights = mixWeights(wave, ENEMY_MIX);
    const total = weights.reduce((s, w) => s + w.weight, 0);
    const counts: Record<string, number> = {};
    const n = 20000;
    for (let i = 0; i < n; i++) {
      const k = pickEnemyKind(wave, rng, ENEMY_MIX);
      counts[k] = (counts[k] ?? 0) + 1;
    }
    for (const w of weights) expect(counts[w.kind] / n).toBeCloseTo(w.weight / total, 1);
  });

  it('announces each new predator exactly once, with a hint', () => {
    const seen = new Set<string>();
    for (let w = 1; w <= 20; w++) {
      for (const m of newKindsInWave(w, ENEMY_MIX)) {
        expect(seen.has(m.kind)).toBe(false);
        seen.add(m.kind);
        if (m.kind !== 'rat') expect(m.hint).toBeTruthy();
      }
    }
    expect(seen.size).toBe(ENEMY_MIX.length);
  });
});
