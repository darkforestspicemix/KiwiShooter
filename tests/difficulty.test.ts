import { describe, expect, it } from 'vitest';
import { BOAR, CAT, type BoarAttack } from '../src/config/balance';
import { BASELINE, DIFFICULTIES as D, DIFFICULTY_ORDER, damageTaken, easeBoss, easeLunge, easierThan, minionCount, nextDifficulty } from '../src/config/difficulty';
import { readBest, recordBest } from '../src/systems/bestScore';
import { loadDifficulty, saveDifficulty } from '../src/systems/difficulty';
import { newRun, retryRun, type RunState, type WaveCheckpoint } from '../src/systems/run';
import { waveSpec } from '../src/systems/waves';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('difficulty levels', () => {
  it('every wave gets harder from easy to hard', () => {
    for (let w = 1; w <= 15; w++) {
      const [e, m, h] = DIFFICULTY_ORDER.map((id) => waveSpec(w, undefined, D[id]));
      for (const key of ['count', 'maxAlive', 'healthMul', 'speedMul', 'bossHealthMul'] as const) {
        expect(e[key], `${key}, wave ${w}`).toBeLessThanOrEqual(m[key]);
        expect(m[key], `${key}, wave ${w}`).toBeLessThanOrEqual(h[key]);
      }
      expect(e.count).toBeGreaterThan(0);
    }
  });
  it('a hit always hurts a little, and never more than on hard', () => {
    expect(damageTaken(20, D.easy)).toBe(8);
    expect(damageTaken(20, D.hard)).toBe(17);
    expect(damageTaken(20, BASELINE)).toBe(20);
    expect(damageTaken(1, D.easy)).toBe(1);
    expect(damageTaken(0, D.easy)).toBe(0);
  });
  it('gives longer warnings and rests on easy, without touching the original numbers', () => {
    const eased = easeBoss<BoarAttack, typeof BOAR>(BOAR, D.easy);
    expect(eased.windupMs.charge).toBeGreaterThan(BOAR.windupMs.charge);
    expect(eased.recoverMs.stomp).toBeGreaterThan(BOAR.recoverMs.stomp);
    expect(easeBoss<BoarAttack, typeof BOAR>(BOAR, BASELINE)).toEqual(BOAR);
    expect(easeLunge(CAT.lunge, D.easy).windupMs).toBeGreaterThan(CAT.lunge.windupMs);
  });
  it('a boss always gets at least one minion', () => {
    expect(minionCount(1, D.easy)).toBe(1);
    expect(minionCount(4, D.easy)).toBe(2);
  });
  it('cycles in the menu and steps down after a loss', () => {
    expect(nextDifficulty('hard')).toBe('easy');
    expect(easierThan('hard')).toBe('medium');
    expect(easierThan('easy')).toBeNull();
  });
  it('is remembered; anything odd in storage means medium', () => {
    const st = memory();
    expect(loadDifficulty(st)).toBe('medium');
    saveDifficulty('easy', st);
    expect(loadDifficulty(st)).toBe('easy');
    st.setItem('kiwi-shooter.difficulty', 'constructor');
    expect(loadDifficulty(st)).toBe('medium');
  });
});

describe('trying again', () => {
  const run: RunState = { ...newRun(1, 'medium'), score: 1000, kills: 50, health: 12, callCharge: 30, upgrades: ['maxHealth'] };
  const at: WaveCheckpoint = { wave: 9, goalsWon: 2, score: 2500, kills: 120, callCharge: 80, upgrades: ['maxHealth'] };
  it('easy: the same wave, with what you had when it began', () => {
    expect(retryRun({ ...run, difficulty: 'easy' }, at)).toMatchObject({ chapter: 1, firstWave: 9, score: 2500, kills: 120, health: null });
  });
  it('medium: the start of the map', () => {
    expect(retryRun(run, at)).toMatchObject({ chapter: 1, firstWave: 6, score: 1000, health: null, upgrades: ['maxHealth'] });
  });
  it('hard: from the beginning', () => {
    expect(retryRun({ ...run, difficulty: 'hard' }, at)).toEqual(newRun(0, 'hard'));
  });
  it('switching to an easier level carries on by the easier rules', () => {
    expect(retryRun({ ...run, difficulty: 'hard' }, at, 'medium')).toMatchObject({ difficulty: 'medium', chapter: 1, firstWave: 6 });
  });
});

describe('best scores', () => {
  it('are kept apart per difficulty; old scores count as hard', () => {
    const st = memory();
    st.setItem('kiwi-shooter.best', '900');
    recordBest(5000, st, 'easy');
    expect(readBest('hard', st)).toBe(900);
    expect(readBest('easy', st)).toBe(5000);
    expect(readBest('medium', st)).toBe(0);
  });
});
