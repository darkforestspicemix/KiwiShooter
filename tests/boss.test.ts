import { describe, expect, it } from 'vitest';
import { BOAR } from '../src/config/balance';
import { BossBrain, boarChooser, chooseAttack, weightedPick } from '../src/systems/boss';
import { createRng } from '../src/systems/rng';

const cfg = BOAR;
const tally = (ctx: { distance: number; canSummon: boolean }, last: 'charge' | 'stomp' | 'summon' | null = null) => {
  const rng = createRng(3);
  const out = { charge: 0, stomp: 0, summon: 0 };
  for (let i = 0; i < 3000; i++) out[chooseAttack(ctx, last, cfg, rng)]++;
  return out;
};

describe('chooseAttack', () => {
  it('never stomps when the kiwi is out of stomp range', () => {
    expect(tally({ distance: cfg.stompMaxRange + 1, canSummon: true }).stomp).toBe(0);
  });
  it('never summons when not allowed', () => {
    expect(tally({ distance: 100, canSummon: false }).summon).toBe(0);
  });
  it('mostly stomps up close and mostly charges from range', () => {
    const close = tally({ distance: 120, canSummon: false });
    expect(close.stomp).toBeGreaterThan(close.charge * 2);
    const far = tally({ distance: 500, canSummon: false });
    expect(far.charge).toBe(3000);
  });
  it('is less likely to repeat the last attack', () => {
    const fresh = tally({ distance: 120, canSummon: true });
    const repeat = tally({ distance: 120, canSummon: true }, 'stomp');
    expect(repeat.stomp).toBeLessThan(fresh.stomp / 2);
  });
});

describe('BossBrain', () => {
  const far = { distance: 500, canSummon: false };

  it('roams first, then winds up, acts and recovers with the configured timings', () => {
    const b = new BossBrain(cfg, boarChooser);
    b.reset(0);
    expect(b.update(cfg.roamMs - 1, far, Math.random)).toBeNull();
    expect(b.update(cfg.roamMs, far, Math.random)).toBe('windup');
    expect(b.attack).toBe('charge');
    let t = cfg.roamMs + cfg.windupMs.charge;
    expect(b.update(t - 1, far, Math.random)).toBeNull();
    expect(b.update(t, far, Math.random)).toBe('act');
    t += 300;
    expect(b.endAct(t)).toBe('recover');
    expect(b.update(t + cfg.recoverMs.charge, far, Math.random)).toBe('roam');
  });

  it('caps an attack that never ends by itself', () => {
    const b = new BossBrain(cfg, boarChooser);
    b.reset(0);
    b.update(cfg.roamMs, far, Math.random);
    const t = cfg.roamMs + cfg.windupMs.charge;
    b.update(t, far, Math.random);
    expect(b.update(t + cfg.actCapMs.charge, far, Math.random)).toBe('recover');
  });

  it('winds up faster once enraged', () => {
    const b = new BossBrain(cfg, boarChooser);
    b.reset(0);
    b.enrage();
    b.update(cfg.roamMs, far, Math.random);
    const fast = cfg.roamMs + cfg.windupMs.charge * cfg.enrageWindupMul;
    expect(b.update(fast, far, Math.random)).toBe('act');
  });

  it('does not summon in the first half-cooldown, and waits a full cooldown between summons', () => {
    const b = new BossBrain(cfg, boarChooser);
    b.reset(0);
    expect(b.summonReady(cfg.summonCooldownMs / 2 - 1)).toBe(false);
    expect(b.summonReady(cfg.summonCooldownMs / 2)).toBe(true);
    // Far away with summon allowed: weights are charge 3, summon 2, so rng 0.99 picks summon.
    const t0 = cfg.summonCooldownMs;
    b.update(t0, { distance: 1000, canSummon: true }, () => 0.99);
    expect(b.attack).toBe('summon');
    const act = t0 + cfg.windupMs.summon;
    b.update(act, { distance: 1000, canSummon: true }, Math.random);
    expect(b.summonReady(act + cfg.summonCooldownMs - 1)).toBe(false);
    expect(b.summonReady(act + cfg.summonCooldownMs)).toBe(true);
  });

  it('an interrupt cancels the attack into a recovery of the given length', () => {
    const b = new BossBrain(cfg, boarChooser);
    b.reset(0);
    b.update(cfg.roamMs, far, Math.random);
    b.interrupt(cfg.roamMs + 100, 2200);
    expect(b.phase).toBe('recover');
    expect(b.update(cfg.roamMs + 2299, far, Math.random)).toBeNull();
    expect(b.update(cfg.roamMs + 2300, far, Math.random)).toBe('roam');
  });
});

describe('weightedPick', () => {
  it('never picks a zero weight and falls back when everything is zero', () => {
    const rng = createRng(5);
    for (let i = 0; i < 500; i++) expect(weightedPick<'a' | 'b'>({ a: 1, b: 0 }, null, rng, 'b')).toBe('a');
    expect(weightedPick<'a' | 'b'>({ a: 0, b: 0 }, null, rng, 'b')).toBe('b');
  });
});
