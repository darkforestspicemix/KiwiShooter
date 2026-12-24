import type { DifficultyId } from '../config/difficulty';
import { CHAPTERS } from '../config/chapters';
import type { ModeId } from '../config/modes';

/** What a best result is for: a mode, or one biome played by itself. */
export type BestOf = ModeId | `biome.${string}`;

/** Where a run's result is kept. */
export const bestSlot = (mode: ModeId, chapter: number): BestOf => (mode === 'biome' ? `biome.${CHAPTERS[chapter].id}` : mode);

/** One best score per mode and difficulty. The original key belongs to the campaign on Hard: scores from before there was a choice. */
const key = (d: DifficultyId, mode: BestOf): string => `kiwi-shooter.best${mode === 'campaign' ? '' : `.${mode}`}${d === 'hard' ? '' : `.${d}`}`;

export interface BestResult {
  best: number;
  newBest: boolean;
}

/** Saves the score if it beats the stored best. Never throws. */
export function recordBest(
  score: number,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage,
  difficulty: DifficultyId = 'hard',
  mode: BestOf = 'campaign',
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
export function readBest(difficulty: DifficultyId = 'hard', storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage, mode: BestOf = 'campaign'): number {
  try {
    return Number(storage?.getItem(key(difficulty, mode)) ?? 0) || 0;
  } catch {
    return 0;
  }
}
