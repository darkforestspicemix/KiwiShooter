import type { DifficultyId } from '../config/difficulty';

/** One best score per difficulty. The original key belongs to Hard: scores from before there was a choice. */
const key = (d: DifficultyId): string => (d === 'hard' ? 'kiwi-shooter.best' : `kiwi-shooter.best.${d}`);

export interface BestResult {
  best: number;
  newBest: boolean;
}

/** Saves the score if it beats the stored best. Never throws. */
export function recordBest(
  score: number,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage,
  difficulty: DifficultyId = 'hard',
): BestResult {
  try {
    const prev = Number(storage?.getItem(key(difficulty)) ?? 0) || 0;
    const newBest = score > prev;
    if (newBest) storage?.setItem(key(difficulty), String(score));
    return { best: Math.max(prev, score), newBest };
  } catch {
    return { best: score, newBest: false }; // storage blocked (private mode etc.)
  }
}

/** Best score so far, or 0. Never throws. */
export function readBest(difficulty: DifficultyId = 'hard', storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): number {
  try {
    return Number(storage?.getItem(key(difficulty)) ?? 0) || 0;
  } catch {
    return 0;
  }
}
