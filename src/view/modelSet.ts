/** Which character models 3D shows: the current ones or the new one-piece ones on trial (kiwi and cat so far). */
export type ModelSet = 'old' | 'new';

/** The characters that have a new model to choose. */
export const RENEWED: readonly string[] = ['kiwi', 'cat'];

const KEY = 'kiwi-shooter.models';
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

function storage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

let current: ModelSet | undefined;

/** The choice in use. ?models=new (or old) in the address sets it; otherwise the last one saved, or the current models. */
export function modelSet(st: Storage | undefined = storage(), search = globalThis.location?.search ?? ''): ModelSet {
  if (current) return current;
  const asked = new URLSearchParams(search).get('models');
  if (asked === 'new' || asked === 'old') setModelSet(asked, st);
  else {
    try {
      current = st?.getItem(KEY) === 'new' ? 'new' : 'old';
    } catch {
      current = 'old';
    }
  }
  return current!;
}

export function setModelSet(set: ModelSet, st: Storage | undefined = storage()): void {
  current = set;
  try {
    st?.setItem(KEY, set);
  } catch {
    /* storage blocked: it just won't be remembered */
  }
}
