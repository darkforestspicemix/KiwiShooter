import type Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { FRESH_RUN, type RunState } from '../systems/run';
import { button } from '../ui/theme';

/** Starts again from an overlay on top of the frozen game: a new run, or the one given. */
export function playAgain(s: Phaser.Scene, run: RunState | typeof FRESH_RUN = FRESH_RUN): void {
  s.scene.stop();
  s.scene.get('Game').scene.restart(run);
}

export function toMenu(s: Phaser.Scene): void {
  s.scene.stop('Game');
  s.scene.start('Menu');
}

/** Two buttons side by side, centred. Returns nothing; both also answer to their key. */
export function choices(s: Phaser.Scene, y: number, items: { label: string; key: string; code: string; run(): void }[], readyInMs = 0): void {
  // Ignore input for a moment, so a fire button still held doesn't press anything.
  // Real time (Date.now), not scene time, so it is the same at any frame rate.
  const readyAt = Date.now() + readyInMs;
  const gap = 16;
  const w = Math.min(250, (s.scale.width - 32) / items.length - gap);
  const x0 = s.scale.width / 2 - (items.length * w + (items.length - 1) * gap) / 2;
  items.forEach((it, i) => {
    const run = () => {
      if (Date.now() < readyAt) return;
      sfx.play('click');
      it.run();
    };
    button(s, x0 + i * (w + gap), y, w, 52, it.label, it.key, run, i === 0);
    s.input.keyboard?.on(`keydown-${it.code}`, run);
  });
}
