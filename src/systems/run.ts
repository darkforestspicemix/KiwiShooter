import { DEFAULT_DIFFICULTY, DIFFICULTIES, type DifficultyId } from '../config/difficulty';
import { chapterFirstWave } from '../config/chapters';
import type { UpgradeId } from './upgrades';

/** Everything carried from one map to the next. Passed as scene data when the game scene restarts. */
export interface RunState {
  difficulty: DifficultyId;
  chapter: number;
  firstWave: number;
  score: number;
  kills: number;
  health: number | null; // null: start at full health
  callCharge: number;
  upgrades: UpgradeId[];
}

export function newRun(chapter = 0, difficulty: DifficultyId = DEFAULT_DIFFICULTY): RunState {
  return { difficulty, chapter, firstWave: chapterFirstWave(chapter), score: 0, kills: 0, health: null, callCharge: 0, upgrades: [] };
}

/** Phaser keeps a scene's old data when restarted without any, so a fresh run is passed explicitly. */
export const FRESH_RUN = { fresh: true } as const;

export function isRunState(data: unknown): data is RunState {
  return !!data && typeof (data as RunState).chapter === 'number' && Array.isArray((data as RunState).upgrades);
}

/** State for the next chapter, carrying over what the player earned. */
export function nextChapter(run: RunState, carry: Pick<RunState, 'score' | 'kills' | 'health' | 'callCharge'>): RunState {
  const chapter = run.chapter + 1;
  return { ...run, ...carry, chapter, firstWave: chapterFirstWave(chapter), upgrades: [...run.upgrades] };
}

/** What the kiwi had when the current wave began: where an Easy retry picks up. */
export type WaveCheckpoint = Pick<RunState, 'score' | 'kills' | 'callCharge' | 'upgrades'> & { wave: number };

/**
 * The run to start after the kiwi fell, by the rules of `difficulty` (which may be easier than the one just
 * played). Always at full health. `run` is the state the current map was entered with.
 */
export function retryRun(run: RunState, at: WaveCheckpoint, difficulty: DifficultyId = run.difficulty): RunState {
  switch (DIFFICULTIES[difficulty].retry) {
    case 'wave':
      return { ...run, difficulty, firstWave: Math.max(run.firstWave, at.wave), score: at.score, kills: at.kills, callCharge: at.callCharge, upgrades: [...at.upgrades], health: null };
    case 'map':
      return { ...run, difficulty, firstWave: chapterFirstWave(run.chapter), upgrades: [...run.upgrades], health: null };
    case 'start':
      return newRun(0, difficulty);
  }
}
