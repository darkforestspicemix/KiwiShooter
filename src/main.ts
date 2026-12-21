import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { GameOverScene } from './scenes/GameOverScene';
import { MenuScene } from './scenes/MenuScene';
import { PauseScene } from './scenes/PauseScene';
import { UpgradeScene } from './scenes/UpgradeScene';
import { PrizeScene } from './scenes/PrizeScene';
import { sfx } from './audio/sfx';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#12200f',
  scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
  physics: { default: 'arcade', arcade: { debug: false } },
  scene: [BootScene, MenuScene, GameScene, PauseScene, UpgradeScene, GameOverScene, PrizeScene],
});

// Dev-only handle for automated playtests; stripped from production builds.
if (import.meta.env.DEV) Object.assign(window, { __game: game, __sfx: sfx });
