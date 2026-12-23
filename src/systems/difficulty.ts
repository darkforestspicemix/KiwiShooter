import { DEFAULT_DIFFICULTY, isDifficultyId, type DifficultyId } from '../config/difficulty';

const KEY = 'kiwi-shooter.difficulty';
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

function storage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** The difficulty last chosen, Medium by default. Never throws. */
export function loadDifficulty(st: Storage | undefined = storage()): DifficultyId {
  try {
    const v = st?.getItem(KEY);
    return isDifficultyId(v) ? v : DEFAULT_DIFFICULTY;
  } catch {
    return DEFAULT_DIFFICULTY;
  }
}

export function saveDifficulty(id: DifficultyId, st: Storage | undefined = storage()): void {
  try {
    st?.setItem(KEY, id);
  } catch {
    /* storage blocked: the choice just won't persist */
  }
}
