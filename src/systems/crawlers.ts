import type { EnemyKind, EnemyMixEntry } from '../config/balance';

/** Not everyone likes things with too many legs: with this off, ordinary predators take their place. */

const KEY = 'kiwi-shooter.crawlers';
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

function storage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** On unless switched off. Never throws. */
export function crawlersOn(st: Storage | undefined = storage()): boolean {
  try {
    return st?.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

export function saveCrawlers(on: boolean, st: Storage | undefined = storage()): void {
  try {
    st?.setItem(KEY, on ? 'on' : 'off');
  } catch {
    /* storage blocked: the choice just won't persist */
  }
}

const STAND_IN: Partial<Record<EnemyKind, EnemyKind>> = { skitter: 'rat', spider: 'possum', centipede: 'dog', scorpion: 'dog', beetle: 'dog', wasp: 'rat' };

/** Who comes instead of `kind` when crawlers are off. */
export const standIn = (kind: EnemyKind, on = crawlersOn()): EnemyKind => (on ? kind : (STAND_IN[kind] ?? kind));

/** The mix with stand-ins, each kind once. */
export function gentleMix(mix: EnemyMixEntry[], on = crawlersOn()): EnemyMixEntry[] {
  if (on) return mix;
  const out: EnemyMixEntry[] = [];
  for (const m of mix) {
    const kind = standIn(m.kind, on);
    const same = out.find((o) => o.kind === kind);
    if (same) Object.assign(same, { weight: same.weight + m.weight, weightPerWave: same.weightPerWave + m.weightPerWave });
    else out.push(kind === m.kind ? { ...m } : { kind, fromWave: m.fromWave, weight: m.weight, weightPerWave: m.weightPerWave });
  }
  return out;
}
