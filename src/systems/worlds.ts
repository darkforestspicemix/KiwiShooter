/** Which worlds the player has set foot in, so the portals can point out a new one. */
const KEY = 'kiwi-shooter.worlds';
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

function storage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** Ids of the worlds visited so far. Never throws. */
export function loadWorlds(st: Storage | undefined = storage()): Set<string> {
  try {
    const list: unknown = JSON.parse(st?.getItem(KEY) ?? '[]');
    return new Set(Array.isArray(list) ? list.map(String) : []);
  } catch {
    return new Set(); // blocked or corrupt storage
  }
}

export function markWorld(id: string, st: Storage | undefined = storage()): void {
  const seen = loadWorlds(st);
  if (seen.has(id)) return;
  try {
    st?.setItem(KEY, JSON.stringify([...seen.add(id)]));
  } catch {
    /* storage blocked: it stays "new" */
  }
}
