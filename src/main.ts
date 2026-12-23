import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { GameOverScene } from './scenes/GameOverScene';
import { MenuScene } from './scenes/MenuScene';
import { PauseScene } from './scenes/PauseScene';
import { UpgradeScene } from './scenes/UpgradeScene';
import { PrizeScene } from './scenes/PrizeScene';
import { GalleryScene } from './scenes/GalleryScene';
import { sfx } from './audio/sfx';
import { language } from './i18n';
import { fontsReady } from './ui/theme';
import '@fontsource/alfa-slab-one/latin-400.css';
import '@fontsource/bebas-neue/latin-400.css';
import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-ext-500.css';
import '@fontsource/barlow-condensed/latin-ext-700.css';
import '@fontsource/bebas-neue/latin-ext-400.css';

document.documentElement.lang = language();
await fontsReady();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#12200f',
  transparent: true, // lets the 3D view show through where the world camera is off
  scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
  // Phaser counts every frame as 1/60 s for a while after a start or a return to the window (its "panic" mode).
  // On a 30 fps screen that is four seconds of slow motion each time.
  fps: { panicMax: 0 },
  physics: { default: 'arcade', arcade: { debug: false } },
  scene: [BootScene, MenuScene, GalleryScene, GameScene, PauseScene, UpgradeScene, GameOverScene, PrizeScene],
});

// Dev-only handle for automated playtests; stripped from production builds.
if (import.meta.env.DEV) Object.assign(window, { __game: game, __sfx: sfx });
