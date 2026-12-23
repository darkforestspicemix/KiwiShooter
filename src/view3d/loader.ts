import { castOf, CHAPTERS, type ChapterDef } from '../config/chapters';
import type { View3D } from './View3D';

/**
 * Loads the 3D view on demand: Three.js lives in its own file that is only downloaded the first time
 * 3D is switched on, so players who stay in 2D never fetch it.
 */
let instance: View3D | null | undefined;
let loading: Promise<View3D | null> | null = null;
let fraction = 0;

/** How much of the 3D art has arrived, 0 to 1. */
export const view3dProgress = (): number => fraction;

/** True once loading has ended, whether or not 3D turned out to work here. */
export const view3dSettled = (): boolean => instance !== undefined;

/** The 3D view, if it is ready to show this chapter right away. */
export function view3dReadyFor(chapter: ChapterDef): View3D | null {
  return instance?.has(castOf(chapter)) ? instance : null;
}

/** The 3D view if it has been loaded and created; null otherwise (never triggers a download). */
export function view3dIfLoaded(): View3D | null {
  return instance ?? null;
}

/**
 * Loads and creates the 3D view once, and whoever lives on `chapter`'s map; resolves to null if WebGL (or the
 * download) isn't available.
 */
export async function loadView3D(chapter: ChapterDef = CHAPTERS[0]): Promise<View3D | null> {
  const view = await create(chapter);
  if (view) await view.prepare(castOf(chapter));
  return view;
}

function create(chapter: ChapterDef): Promise<View3D | null> {
  if (instance !== undefined) return Promise.resolve(instance);
  loading ??= import('./View3D')
    .then(async (m) => {
      await m.loadAssets((f) => (fraction = f), castOf(chapter)); // the models first, so nothing pops in later
      return (instance = m.createView3D());
    })
    .catch((err) => {
      console.warn('3D view could not be loaded, staying in 2D', err);
      return (instance = null);
    });
  return loading;
}
