import { describe, expect, it } from 'vitest';
import { GOALS, WAVES } from '../src/config/balance';
import { castOf, CHAPTERS } from '../src/config/chapters';
import { BASELINE, DIFFICULTIES } from '../src/config/difficulty';
import { BOUNTIES, bountyOf, cardsFor, DEFAULT_MODE, mixFor, firstWaveOf, goalOf, isLastRound, MODES, roundNumber, roundsOf } from '../src/config/modes';
import { bestSlot, readBest, recordBest } from '../src/systems/bestScore';
import { atEdge, clock, exitPoint, fleePoint, Forage, Nest, raceTime, Trail } from '../src/systems/goals';
import { createRng } from '../src/systems/rng';
import { newRun, nextChapter, retryRun } from '../src/systems/run';
import { WaveManager } from '../src/systems/waves';

const FIELD = { width: 2400, height: 1600, margin: 0 };

describe('foraging', () => {
  it('carries a few at a time, slower the more it has', () => {
    const f = new Forage(8, 3, 0.1);
    expect([f.take(), f.take(), f.take(), f.take()]).toEqual([true, true, true, false]);
    expect(f.speedMul).toBeCloseTo(0.7);
    expect(f.deliver()).toBe(3);
    expect([f.delivered, f.carried, f.speedMul]).toEqual([3, 0, 1]);
  });

  it('drops some when hit, never more than it has', () => {
    const f = new Forage(8, 5, 0.1);
    f.take();
    f.take();
    expect(f.spill(1)).toBe(1);
    expect(f.spill(5)).toBe(1);
    expect(f.spill(5)).toBe(0);
  });

  it('counts only what reached the burrow', () => {
    const f = new Forage(2, 5, 0.1);
    f.take();
    f.take();
    expect(f.outcome(false)).toBeNull();
    expect(f.outcome(true)).toBe('lost');
    f.deliver();
    expect(f.outcome(true)).toBe('won'); // on the bell still counts
  });
});

describe('nest', () => {
  it('lets eggs be taken, dropped, saved and lost, in that order only', () => {
    const n = new Nest(3);
    expect(n.set(0, 'lost')).toBe(false);
    expect(n.set(0, 'taken')).toBe(true);
    expect(n.set(0, 'taken')).toBe(false); // one thief per egg
    expect(n.set(0, 'dropped')).toBe(true);
    expect(n.set(0, 'taken')).toBe(true); // snatched off the ground
    expect(n.set(0, 'lost')).toBe(true);
    expect(n.set(0, 'home')).toBe(false);
    expect(n.left).toBe(2);
  });

  it('is won with one egg left, and lost at once with none', () => {
    const n = new Nest(2);
    for (const s of ['taken', 'lost'] as const) n.set(0, s);
    expect(n.outcome(false)).toBeNull();
    expect(n.outcome(true)).toBe('won');
    for (const s of ['taken', 'lost'] as const) n.set(1, s);
    expect(n.outcome(false)).toBe('lost');
  });
});

describe('running away', () => {
  it('leaves the map on the far side from the hunter', () => {
    expect(exitPoint({ x: 1200, y: 800 }, { x: 1300, y: 800 }, FIELD)).toEqual({ x: 0, y: 800 });
    const rng = createRng(3);
    for (let i = 0; i < 200; i++) {
      const [self, hunter] = [0, 1].map(() => ({ x: rng() * 2400, y: rng() * 1600 }));
      expect(atEdge(exitPoint(self, hunter, FIELD), { ...FIELD, margin: 1 })).toBe(true);
    }
    expect(atEdge(exitPoint({ x: 5, y: 5 }, { x: 5, y: 5 }, FIELD), { ...FIELD, margin: 1 })).toBe(true);
  });

  it('flees away from the hunter, inside the map', () => {
    const rng = createRng(5);
    for (let i = 0; i < 100; i++) {
      const p = fleePoint({ x: 1200, y: 800 }, { x: 1300, y: 800 }, { ...FIELD, margin: 100 }, rng);
      expect(Math.hypot(p.x - 1300, p.y - 800)).toBeGreaterThan(150);
      expect(p.x).toBeGreaterThanOrEqual(100);
      expect(p.y).toBeLessThanOrEqual(1500);
    }
  });

  it('strings followers out along the path walked', () => {
    const t = new Trail(10);
    for (let x = 0; x <= 100; x += 5) t.push({ x, y: 0 });
    expect(t.at(0).x).toBeCloseTo(90);
    expect(t.at(2).x).toBeCloseTo(70);
    expect(new Trail(10).at(1)).toEqual({ x: 0, y: 0 });
  });
});

describe('modes', () => {
  it('mixes the goals through the campaign, with a warm-up first and the boss last', () => {
    for (let c = 0; c < CHAPTERS.length; c++) {
      const r = roundsOf('campaign', c);
      expect(r.map((x) => x.wave)).toEqual([1, 2, 3, 4, 5].map((n) => CHAPTERS[c].stage * 5 + n));
      expect([r[0].goal, r[4].goal]).toEqual([null, null]);
      expect(r.map((x) => x.goal).filter(Boolean).sort()).toEqual(['bounty', 'forage', 'nest']);
    }
  });

  it('never mixes a goal into the normal mode, which is what PLAY starts', () => {
    expect(DEFAULT_MODE).toBe('normal');
    for (let c = 0; c < CHAPTERS.length; c++) {
      const r = roundsOf('normal', c);
      expect(r.map((x) => x.wave)).toEqual(roundsOf('campaign', c).map((x) => x.wave));
      expect(r.every((x) => x.goal === null)).toBe(true);
    }
    expect(nextChapter(newRun(), { score: 0, kills: 0, health: 100, callCharge: 0 }, 1).mode).toBe('normal');
  });

  it('plays any biome by itself: waves 1 to 5, everyone from that map, no way on', () => {
    for (let c = 0; c < CHAPTERS.length; c++) {
      expect(roundsOf('biome', c)).toEqual([1, 2, 3, 4, 5].map((wave) => ({ wave, goal: null })));
      const mix = mixFor('biome', c);
      expect(mix.map((m) => m.kind)).toEqual(CHAPTERS[c].mix.map((m) => m.kind));
      expect(Math.min(...mix.map((m) => m.fromWave))).toBe(1);
      expect(Math.max(...mix.map((m) => m.fromWave))).toBeLessThan(5); // everyone gets a turn before the boss
      expect(newRun(c, 'hard', 'biome')).toMatchObject({ chapter: c, firstWave: 1, path: [], upgrades: [] });
    }
    expect(mixFor('normal', 2)).toBe(CHAPTERS[2].mix);
    const run = newRun(4, 'hard', 'biome');
    const fell = { wave: 3, score: 9, kills: 9, callCharge: 0, goalsWon: 0, upgrades: [] };
    expect(['easy', 'medium', 'hard'].map((d) => { const r = retryRun(run, fell, d as 'easy'); return [r.chapter, r.firstWave]; })).toEqual([[4, 3], [4, 1], [4, 1]]);
    expect(isLastRound('biome', 4, 5)).toBe(true);
    expect(new Set(CHAPTERS.map((_, i) => bestSlot('biome', i))).size).toBe(CHAPTERS.length);
  });

  it('gives cards for bosses, goals met, and plain waves only where there are no goals', () => {
    expect([1, 2, 3, 4, 5].map((w) => cardsFor('normal', 0, w, false))).toEqual([0, 1, 1, 1, 1]);
    expect([1, 2, 3, 4, 5].map((w) => cardsFor('campaign', 0, w, true))).toEqual([0, 1, 1, 1, 1]);
    expect([1, 2, 3, 4, 5].map((w) => cardsFor('campaign', 0, w, false))).toEqual([0, 0, 0, 0, 1]);
    expect(cardsFor('bossRush', 0, 5, false)).toBe(2);
  });

  it('numbers rounds the way the player counts them', () => {
    expect(firstWaveOf('nest', 1)).toBe(6);
    expect(roundNumber('nest', 1, 6)).toBe(4);
    expect(roundNumber('campaign', 1, 6)).toBe(6);
    expect(firstWaveOf('bossRush', 2)).toBe(15);
    expect(roundNumber('bossRush', 2, 15)).toBe(3);
    expect([isLastRound('nest', 0, 2), isLastRound('nest', 0, 3), isLastRound('campaign', 0, 4), isLastRound('campaign', 0, 5), isLastRound('bossRush', 0, 5)]).toEqual([false, true, false, true, true]);
    expect(goalOf('bossRush', 0, 5)).toBeNull();
  });

  it('never makes a boss wave a goal', () => {
    for (const m of ['campaign', ...MODES.map((x) => x.id)] as const) for (let c = 0; c < CHAPTERS.length; c++) for (const r of roundsOf(m, c)) if (r.wave % WAVES.bossEvery === 0) expect(r.goal).toBeNull();
  });

  it('wants only those who live on the map, and guards who do too', () => {
    BOUNTIES.forEach((list, c) => {
      expect(new Set(list.map((b) => b.trick)).size).toBe(3);
      for (const b of list) {
        expect(castOf(CHAPTERS[c])).toContain(b.kind);
        if (b.guard) expect(castOf(CHAPTERS[c])).toContain(b.guard);
      }
    });
    expect(new Set([0, 1, 2].map((i) => bountyOf('bounty', 1, 6 + i).name)).size).toBe(3);
    expect(bountyOf('campaign', 0, 3)).toBe(BOUNTIES[0][0]);
  });

  it('asks less of beginners', () => {
    const { easy, medium, hard } = DIFFICULTIES;
    expect(easy.goalNeed).toBeLessThan(medium.goalNeed);
    expect(medium.goalNeed).toBeLessThan(hard.goalNeed);
    expect(easy.goalTime).toBeGreaterThan(hard.goalTime);
  });
});

describe('runs in a mode', () => {
  it('keeps the mode, its waves and its clock', () => {
    const run = newRun(0, 'medium', 'bossRush');
    expect(run.firstWave).toBe(5);
    const next = nextChapter(run, { score: 1, kills: 2, health: null, callCharge: 0, fightMs: 9000, goalsWon: 0 });
    expect([next.mode, next.firstWave, next.fightMs]).toEqual(['bossRush', 10, 9000]);
    const at = { wave: 10, score: 1, kills: 2, callCharge: 0, upgrades: [], goalsWon: 0 };
    expect(retryRun({ ...next, fightMs: 15000 }, at)).toMatchObject({ firstWave: 10, fightMs: 15000 });
    expect(retryRun(next, at, 'hard')).toMatchObject({ mode: 'bossRush', firstWave: 5, fightMs: 0 });
  });

  it('keeps a record per mode; the marathon wants the lowest time', () => {
    const v: Record<string, string> = {};
    const st = { getItem: (k: string) => v[k] ?? null, setItem: (k: string, x: string) => void (v[k] = x) };
    recordBest(500, st, 'hard');
    expect(recordBest(300, st, 'hard', 'nest')).toEqual({ best: 300, newBest: true });
    expect(readBest('hard', st)).toBe(500);
    expect(recordBest(60000, st, 'easy', 'bossRush').newBest).toBe(true);
    expect(recordBest(70000, st, 'easy', 'bossRush')).toEqual({ best: 60000, newBest: false });
    expect(recordBest(50000, st, 'easy', 'bossRush')).toEqual({ best: 50000, newBest: true });
  });

  it('reads the clock', () => {
    expect([clock(65000), clock(64001), clock(0), clock(-5), clock(1)]).toEqual(['1:05', '1:05', '0:00', '0:00', '0:01']);
    expect(raceTime(65230)).toBe('1:05.2');
  });
});

describe('goal waves', () => {
  it('keep sending predators until the goal is settled', () => {
    let alive = 0;
    let sent = 0;
    const w = new WaveManager({ spawnPack: (n) => ((alive += n), (sent += n), n), spawnBoss: () => 1, aliveCount: () => alive, isOpen: (n) => n === 1 }, WAVES, BASELINE);
    w.start(0);
    const events = [];
    let now = 0;
    for (; now < 120000; now += 100) {
      events.push(...w.update(now));
      if (now % 1000 === 0) alive = 0; // all beaten, again and again
    }
    expect(events.map((e) => e.type)).toEqual(['waveStarted']);
    expect(sent).toBeGreaterThan(w.spec!.count);
    alive = 3;
    w.finish();
    expect(w.update(now).map((e) => e.type)).toEqual(['waveCleared']); // whoever is still out there
    alive = 0;
    const next = [];
    for (let i = 0; i < 100; i++) next.push(...w.update((now += 100)));
    expect(next[0]).toEqual({ type: 'waveStarted', wave: 2 });
    expect(w.spec!.open).toBe(false);
  });

  it('put fewer predators on the map than a plain wave', () => {
    expect(GOALS.pressure.alive).toBeLessThan(1);
  });
});
