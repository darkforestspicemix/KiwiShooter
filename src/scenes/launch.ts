import type Phaser from 'phaser';
import { CHAPTERS } from '../config/chapters';
import { t } from '../i18n';
import { FRESH_RUN, type FreshRun } from '../systems/run';
import { goFullscreen } from '../view/stage';
import { loadViewMode } from '../view/viewMode';
import { loadView3D, view3dProgress, view3dReadyFor } from '../view3d/loader';

/** What was chosen while the 3D art is still on its way. Outlives the scene, which starts over when a phone goes full screen. */
let begun: FreshRun | null = null;

export const chosen = (): FreshRun | null => begun;

/** Starts a run from a menu. `show` is given a line to display while the 3D art loads. */
export function launch(s: Phaser.Scene, run: FreshRun, show: (text: string) => void): void {
  if (begun) return;
  begun = run;
  goFullscreen();
  waitForArt(s, show);
}

/** Goes on waiting after the window changed size and the menu was built again. */
export function resumeLaunch(s: Phaser.Scene, show: (text: string) => void): void {
  if (begun) waitForArt(s, show);
}

function waitForArt(s: Phaser.Scene, show: (text: string) => void): void {
  const enter = () => {
    const run = begun ?? FRESH_RUN;
    begun = null;
    s.scene.start('Game', run);
  };
  const map = CHAPTERS[begun?.chapter ?? 0];
  if (loadViewMode() === '2d' || view3dReadyFor(map)) return enter();
  // Wait for the 3D art, so the game doesn't open in 2D and switch mid-fight. If it fails, 2D it is.
  const tell = () => show(map === CHAPTERS[0] ? t('ENTERING THE BUSH  {n}%', { n: Math.round(view3dProgress() * 100) }) : t('ON THE WAY…'));
  tell();
  s.time.addEvent({ delay: 100, loop: true, callback: tell });
  let here = true;
  s.events.once('shutdown', () => (here = false));
  void loadView3D(map).then(() => here && enter());
}
