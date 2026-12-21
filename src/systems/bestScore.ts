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
