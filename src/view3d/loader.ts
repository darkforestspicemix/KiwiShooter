import type { View3D } from './View3D';

/**
 * Loads the 3D view on demand: Three.js lives in its own file that is only downloaded the first time
 * 3D is switched on, so players who stay in 2D never fetch it.
 */
let instance: View3D | null | undefined;
let loading: Promise<View3D | null> | null = null;

/** The 3D view if it has been loaded and created; null otherwise (never triggers a download). */
export function view3dIfLoaded(): View3D | null {
  return instance ?? null;
}

/** Loads and creates the 3D view once; resolves to null if WebGL (or the download) isn't available. */
export function loadView3D(): Promise<View3D | null> {
  if (instance !== undefined) return Promise.resolve(instance);
  loading ??= import('./View3D')
    .then((m) => (instance = m.createView3D()))
    .catch((err) => {
      console.warn('3D view could not be loaded, staying in 2D', err);
      return (instance = null);
    });
  return loading;
}
