const KEY = 'kiwi-shooter.best';

export interface BestResult {
  best: number;
  newBest: boolean;
}

/** Saves the score if it beats the stored best. Never throws. */
export function recordBest(
  score: number,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage,
): BestResult {
  try {
    const prev = Number(storage?.getItem(KEY) ?? 0) || 0;
    const newBest = score > prev;
    if (newBest) storage?.setItem(KEY, String(score));
    return { best: Math.max(prev, score), newBest };
  } catch {
    return { best: score, newBest: false }; // storage blocked (private mode etc.)
  }
}

/** Best score so far, or 0. Never throws. */
export function readBest(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): number {
  try {
    return Number(storage?.getItem(KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}
