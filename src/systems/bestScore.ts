import type { DifficultyId } from '../config/difficulty';
import type { ModeId } from '../config/modes';

/** One best score per mode and difficulty. The original key belongs to the campaign on Hard: scores from before there was a choice. */
const key = (d: DifficultyId, mode: ModeId): string => `kiwi-shooter.best${mode === 'campaign' ? '' : `.${mode}`}${d === 'hard' ? '' : `.${d}`}`;

export interface BestResult {
  best: number;
  newBest: boolean;
}

/** Saves the score if it beats the stored best. Never throws. */
export function recordBest(
  score: number,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage,
  difficulty: DifficultyId = 'hard',
  mode: ModeId = 'campaign',
): BestResult {
  try {
    const prev = Number(storage?.getItem(key(difficulty, mode)) ?? 0) || 0;
    // The marathon is a race: its record is a time, and less is better.
    const race = mode === 'bossRush';
    const newBest = race ? !prev || score < prev : score > prev;
    if (newBest) storage?.setItem(key(difficulty, mode), String(score));
    return { best: newBest ? score : prev, newBest };
  } catch {
    return { best: score, newBest: false }; // storage blocked (private mode etc.)
  }
}

/** Best score (for the marathon: best time in ms) so far, or 0. Never throws. */
export function readBest(difficulty: DifficultyId = 'hard', storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage, mode: ModeId = 'campaign'): number {
  try {
    return Number(storage?.getItem(key(difficulty, mode)) ?? 0) || 0;
  } catch {
    return 0;
  }
}
