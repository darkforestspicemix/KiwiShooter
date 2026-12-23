import { WAVES, type EnemyKind } from '../config/balance';
import { CHAPTERS } from '../config/chapters';
import type { CharacterId } from '../view3d/characters';

const KEY = 'kiwi-shooter.met';
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

function storage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** Characters met so far. The kiwi is always known. Never throws. */
export function loadMet(st: Storage | undefined = storage()): Set<CharacterId> {
  const met = new Set<CharacterId>(['kiwi']);
  try {
    const raw = st?.getItem(KEY);
    if (raw) for (const id of JSON.parse(raw) as CharacterId[]) met.add(id);
  } catch {
    /* blocked or corrupt storage: just the kiwi */
  }
  return met;
}

/** Records a meeting. Returns true if it was new. */
export function markMet(id: CharacterId, st: Storage | undefined = storage()): boolean {
  const met = loadMet(st);
  if (met.has(id)) return false;
  met.add(id);
  try {
    st?.setItem(KEY, JSON.stringify([...met]));
  } catch {
    /* storage blocked: remembered for this visit only */
  }
  return true;
}

/** The first wave a predator can turn up on, and on which map: regular waves from the mixes, bosses on their chapter's last wave. */
export function firstAppearance(kind: EnemyKind): { wave: number; chapter: string } | null {
  for (let c = 0; c < CHAPTERS.length; c++) {
    const ch = CHAPTERS[c];
    const lastWave = (ch.stage + 1) * WAVES.bossEvery;
    if (ch.boss === kind) return { wave: lastWave, chapter: ch.name };
    const entry = ch.mix.find((m) => m.kind === kind);
    if (entry) return { wave: entry.fromWave, chapter: ch.name };
  }
  return null;
}
