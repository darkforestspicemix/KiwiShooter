export type ViewMode = '2d' | '3d';

const KEY = 'kiwi-shooter.view';
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

function storage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** The saved view, 3D by default (the game falls back to 2D by itself where 3D can't run). Never throws. */
export function loadViewMode(st: Storage | undefined = storage()): ViewMode {
  try {
    return st?.getItem(KEY) === '2d' ? '2d' : '3d';
  } catch {
    return '3d';
  }
}

export function saveViewMode(mode: ViewMode, st: Storage | undefined = storage()): void {
  try {
    st?.setItem(KEY, mode);
  } catch {
    /* storage blocked: the choice just won't persist */
  }
}

export function otherMode(mode: ViewMode): ViewMode {
  return mode === '2d' ? '3d' : '2d';
}
