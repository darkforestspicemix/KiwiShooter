import { DEFAULT_DIFFICULTY, DIFFICULTIES, type DifficultyId } from '../config/difficulty';
import { CHAPTERS, pathTo } from '../config/chapters';
import { DEFAULT_MODE, firstWaveOf, type ModeId } from '../config/modes';
import type { UpgradeId } from './upgrades';

/** Everything carried from one map to the next. Passed as scene data when the game scene restarts. */
export interface RunState {
  mode: ModeId;
  difficulty: DifficultyId;
  chapter: number;
  /** Maps already behind the player, in order. */
  path: number[];
  firstWave: number;
  score: number;
  kills: number;
  health: number | null; // null: start at full health
  callCharge: number;
  upgrades: UpgradeId[];
  /** Time spent fighting so far: what the boss marathon is judged by. */
  fightMs: number;
  goalsWon: number;
}

export function newRun(chapter = 0, difficulty: DifficultyId = DEFAULT_DIFFICULTY, mode: ModeId = DEFAULT_MODE): RunState {
  return { mode, difficulty, chapter, path: mode === 'biome' ? [] : pathTo(chapter), firstWave: firstWaveOf(mode, chapter), fightMs: 0, goalsWon: 0, score: 0, kills: 0, health: null, callCharge: 0, upgrades: [] };
}

/** Phaser keeps a scene's old data when restarted without any, so a fresh run is passed explicitly. */
export interface FreshRun {
  fresh: true;
  mode?: ModeId;
  /** The map to begin on; the first one if left out. */
  chapter?: number;
}
export const FRESH_RUN: FreshRun = { fresh: true };

export function isRunState(data: unknown): data is RunState {
  return !!data && typeof (data as RunState).chapter === 'number' && Array.isArray((data as RunState).upgrades);
}

/** State for the map the player chose (`chapter`), carrying over what the player earned. */
export function nextChapter(run: RunState, carry: Pick<RunState, 'score' | 'kills' | 'health' | 'callCharge'> & Partial<Pick<RunState, 'fightMs' | 'goalsWon'>>, chapter = CHAPTERS[run.chapter].next[0]): RunState {
  return { ...run, ...carry, chapter, path: [...run.path, run.chapter], firstWave: firstWaveOf(run.mode, chapter), upgrades: [...run.upgrades] };
}

/** What the kiwi had when the current wave began: where an Easy retry picks up. */
export type WaveCheckpoint = Pick<RunState, 'score' | 'kills' | 'callCharge' | 'upgrades' | 'goalsWon'> & { wave: number };

/**
 * The run to start after the kiwi fell, by the rules of `difficulty` (which may be easier than the one just
 * played). Always at full health. `run` is the state the current map was entered with, with the time fought until now:
 * the marathon's clock doesn't forgive a lost fight, except by starting over.
 */
export function retryRun(run: RunState, at: WaveCheckpoint, difficulty: DifficultyId = run.difficulty): RunState {
  switch (DIFFICULTIES[difficulty].retry) {
    case 'wave':
      return { ...run, difficulty, firstWave: Math.max(run.firstWave, at.wave), score: at.score, kills: at.kills, callCharge: at.callCharge, goalsWon: at.goalsWon, upgrades: [...at.upgrades], health: null };
    case 'map':
      return { ...run, difficulty, firstWave: firstWaveOf(run.mode, run.chapter), upgrades: [...run.upgrades], health: null };
    case 'start':
      return newRun(run.mode === 'biome' ? run.chapter : 0, difficulty, run.mode);
  }
}
