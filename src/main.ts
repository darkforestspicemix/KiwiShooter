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

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#12200f',
  transparent: true, // lets the 3D view show through where the world camera is off
  scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
  physics: { default: 'arcade', arcade: { debug: false } },
  scene: [BootScene, MenuScene, GalleryScene, GameScene, PauseScene, UpgradeScene, GameOverScene, PrizeScene],
});

// Dev-only handle for automated playtests; stripped from production builds.
if (import.meta.env.DEV) Object.assign(window, { __game: game, __sfx: sfx });
