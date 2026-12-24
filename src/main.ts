import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { GameOverScene } from './scenes/GameOverScene';
import { MenuScene } from './scenes/MenuScene';
import { BiomesScene } from './scenes/BiomesScene';
import { ModesScene } from './scenes/ModesScene';
import { PauseScene } from './scenes/PauseScene';
import { UpgradeScene } from './scenes/UpgradeScene';
import { PrizeScene } from './scenes/PrizeScene';
import { GalleryScene } from './scenes/GalleryScene';
import { sfx } from './audio/sfx';
import { language } from './i18n';
import { fontsReady } from './ui/theme';
import { mountStage, onStage, pageToStage, stage } from './view/stage';
import '@fontsource/alfa-slab-one/latin-400.css';
import '@fontsource/bebas-neue/latin-400.css';
import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-ext-500.css';
import '@fontsource/barlow-condensed/latin-ext-700.css';
import '@fontsource/bebas-neue/latin-ext-400.css';

document.documentElement.lang = language();
await fontsReady();
mountStage(document.getElementById('game')!);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#12200f',
  transparent: true, // lets the 3D view show through where the world camera is off
  scale: { mode: Phaser.Scale.NONE, width: stage().width, height: stage().height, zoom: 1 / stage().scale },
  input: { activePointers: 4 }, // two thumbs, and a finger to spare
  // Phaser counts every frame as 1/60 s for a while after a start or a return to the window (its "panic" mode).
  // On a 30 fps screen that is four seconds of slow motion each time.
  fps: { panicMax: 0 },
  physics: { default: 'arcade', arcade: { debug: false } },
  scene: [BootScene, MenuScene, ModesScene, BiomesScene, GalleryScene, GameScene, PauseScene, UpgradeScene, GameOverScene, PrizeScene],
});

// The stage decides the size (see view/stage.ts), and where on it a touch or the mouse is.
game.events.once(Phaser.Core.Events.READY, () => {
  // The canvas fills the stage to the pixel, whatever Phaser rounds its size to.
  for (const side of ['width', 'height']) game.canvas.style.setProperty(side, '100%', 'important');
  onStage((s) => {
    game.scale.zoom = 1 / s.scale;
    game.scale.resize(s.width, s.height);
  });
});
game.input.transformPointer = (pointer, pageX, pageY) => {
  pointer.prevPosition.copy(pointer.position);
  const p = pageToStage(stage(), pageX, pageY);
  pointer.position.set(p.x, p.y);
};
// Phones only let sound start when a finger lifts, not when it lands.
window.addEventListener('touchend', () => sfx.unlock());

// Dev-only handle for automated playtests; stripped from production builds.
if (import.meta.env.DEV) Object.assign(window, { __game: game, __sfx: sfx });
