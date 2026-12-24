import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { DIFFICULTIES, nextDifficulty } from '../config/difficulty';
import { t } from '../i18n';
import { loadDifficulty, saveDifficulty } from '../systems/difficulty';
import { FRESH_RUN, type FreshRun, type RunState } from '../systems/run';
import { button } from '../ui/theme';
import { isTouch } from '../view/stage';

/** Starts again from an overlay on top of the frozen game: a new run, or the one given. */
export function playAgain(s: Phaser.Scene, run: RunState | FreshRun = FRESH_RUN): void {
  s.scene.stop();
  s.scene.get('Game').scene.restart(run);
}

export function toMenu(s: Phaser.Scene, screen: 'Menu' | 'Biomes' = 'Menu'): void {
  s.scene.stop('Game');
  s.scene.start(screen);
}

/** Layouts are fixed when a screen is built: build it again, with the same data, whenever the window changes. */
export function relayout(s: Phaser.Scene, data?: object): void {
  const again = () => s.scene.restart(data);
  s.scale.on(Phaser.Scale.Events.RESIZE, again);
  s.events.once(Phaser.Scenes.Events.SHUTDOWN, () => s.scale.off(Phaser.Scale.Events.RESIZE, again));
}

/** Height of the buttons on overlays: a finger needs more room than a mouse. */
export const choiceHeight = (): number => (isTouch() ? 78 : 52);

/** The bottom row of a screen for picking something: back to the menu, and the difficulty. `changed` runs after a new one is set. */
export function backAndLevel(s: Phaser.Scene, y: number, changed: () => void): void {
  const cx = s.scale.width / 2;
  const w = Math.min(340, (s.scale.width - 64) / 2);
  const text = () => t('DIFFICULTY   {level}', { level: t(DIFFICULTIES[loadDifficulty()].label) });
  const next = () => {
    sfx.unlock();
    sfx.play('click');
    saveDifficulty(nextDifficulty(loadDifficulty()));
    level.setLabel(text());
    changed();
  };
  const back = () => {
    sfx.play('click');
    s.scene.start('Menu');
  };
  button(s, cx - w - 8, y, w, choiceHeight(), t('BACK'), 'ESC', back);
  const level = button(s, cx + 8, y, w, choiceHeight(), text(), 'D', next);
  s.input.keyboard?.on('keydown-ESC', back);
  s.input.keyboard?.on('keydown-D', next);
}

/** Two buttons side by side, centred. Returns nothing; both also answer to their key. */
export function choices(s: Phaser.Scene, y: number, items: { label: string; key: string; code: string; run(): void }[], readyInMs = 0): void {
  // Ignore input for a moment, so a fire button still held doesn't press anything.
  // Real time (Date.now), not scene time, so it is the same at any frame rate.
  const readyAt = Date.now() + readyInMs;
  const gap = 16;
  const w = Math.min(isTouch() ? 300 : 250, (s.scale.width - 32) / items.length - gap);
  const x0 = s.scale.width / 2 - (items.length * w + (items.length - 1) * gap) / 2;
  items.forEach((it, i) => {
    const run = () => {
      if (Date.now() < readyAt) return;
      sfx.play('click');
      it.run();
    };
    button(s, x0 + i * (w + gap), y, w, choiceHeight(), it.label, it.key, run, i === 0);
    s.input.keyboard?.on(`keydown-${it.code}`, run);
  });
}
