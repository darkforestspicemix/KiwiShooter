import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { readBest } from '../systems/bestScore';
import { FRESH_RUN } from '../systems/run';
import { loadViewMode, otherMode, saveViewMode } from '../view/viewMode';
import { view3dIfLoaded } from '../view3d/loader';
import { loadQuality, saveQuality } from '../view/quality';
import { loadMet } from '../systems/bestiary';
import { GALLERY } from '../config/gallery';

const FONT = 'sans-serif';

const CONTROLS: [string, string][] = [
  ['WASD', 'move'],
  ['Mouse', 'aim · hold left click to fire'],
  ['1 2 3 / wheel', 'switch weapon'],
  ['Space', 'dodge'],
  ['E / right click', 'Kiwi Call (when charged)'],
  ['Esc / P', 'pause'],
  ['M', 'sound on/off'],
  ['V', 'switch 2D / 3D view'],
  ['G', 'character gallery'],
  ['F', 'show frame rate (in game)'],
];

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create(): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    this.input.setDefaultCursor('default');
    view3dIfLoaded()?.hide(); // the menu is 2D

    // Bush backdrop.
    this.add.tileSprite(0, 0, width, height, 'ground').setOrigin(0, 0);
    const rng = new Phaser.Math.RandomDataGenerator(['kiwi']);
    for (let i = 0; i < 14; i++) {
      const x = rng.between(0, width);
      const y = rng.between(0, height);
      if (Math.abs(x - cx) < 260 && y > 60 && y < height - 60) continue; // keep the centre readable
      this.add.image(x, y, 'tree').setScale(rng.realInRange(0.9, 1.4)).setAlpha(0.9);
    }
    this.add.rectangle(cx, height / 2, 560, Math.min(560, height - 40), 0x0b1a08, 0.72).setStrokeStyle(2, 0x6fd04a, 0.4);

    let y = height / 2 - Math.min(250, height / 2 - 40);
    const kiwi = this.add.image(cx, y + 30, 'kiwi').setScale(2.2);
    this.tweens.add({ targets: kiwi, y: kiwi.y - 6, yoyo: true, repeat: -1, duration: 500, ease: 'Sine.InOut' });
    y += 80;
    this.add
      .text(cx, y, 'KIWI SHOOTER', { fontFamily: FONT, fontSize: '52px', color: '#ffffff', stroke: '#0b1a08', strokeThickness: 8 })
      .setOrigin(0.5);
    y += 44;
    this.add
      .text(cx, y, 'Defend the bush from introduced predators', { fontFamily: FONT, fontSize: '18px', color: '#cfe8b8' })
      .setOrigin(0.5);

    y += 44;
    for (const [key, what] of CONTROLS) {
      this.add.text(cx - 20, y, key, { fontFamily: FONT, fontSize: '16px', color: '#ffe27a' }).setOrigin(1, 0.5);
      this.add.text(cx, y, what, { fontFamily: FONT, fontSize: '16px', color: '#ffffff' }).setOrigin(0, 0.5);
      y += 24;
    }

    y += 18;
    const best = readBest();
    if (best > 0) {
      this.add.text(cx, y, `Best score ${best}`, { fontFamily: FONT, fontSize: '18px', color: '#ffe27a' }).setOrigin(0.5);
    }
    y += 40;
    const start = this.add
      .text(cx, y, 'Click or press Enter to start', { fontFamily: FONT, fontSize: '24px', color: '#ffffff', stroke: '#0b1a08', strokeThickness: 4 })
      .setOrigin(0.5);
    this.tweens.add({ targets: start, alpha: 0.4, yoyo: true, repeat: -1, duration: 700 });

    const soundLabel = this.add
      .text(width - 16, height - 14, '', { fontFamily: FONT, fontSize: '14px', color: '#cfe8b8' })
      .setOrigin(1, 1);
    const refreshSound = () => soundLabel.setText(sfx.muted ? 'Sound off (M)' : 'Sound on (M)');
    refreshSound();

    // View: 2D / 3D, remembered. Click it or press V.
    const viewLabel = this.add
      .text(width - 16, height - 38, '', { fontFamily: FONT, fontSize: '16px', color: '#ffe27a' })
      .setOrigin(1, 1)
      .setInteractive({ useHandCursor: true });
    const refreshView = () => viewLabel.setText(`View: ${loadViewMode() === '3d' ? '3D' : '2D'}  (V to switch)`);
    const toggleView = () => {
      saveViewMode(otherMode(loadViewMode()));
      refreshView();
      sfx.play('click');
    };
    refreshView();
    viewLabel.on('pointerdown', (_p: unknown, _x: unknown, _y: unknown, ev: { stopPropagation(): void }) => {
      ev.stopPropagation(); // don't also start the game
      toggleView();
    });
    this.input.keyboard?.on('keydown-V', toggleView);

    // 3D quality: High (shadows, sharper) or Low (smoother on slower computers).
    const qualityLabel = this.add
      .text(width - 16, height - 62, '', { fontFamily: FONT, fontSize: '16px', color: '#ffe27a' })
      .setOrigin(1, 1)
      .setInteractive({ useHandCursor: true });
    const refreshQuality = () => qualityLabel.setText(`3D quality: ${loadQuality() === 'high' ? 'High' : 'Low'}`);
    refreshQuality();
    qualityLabel.on('pointerdown', (_p: unknown, _x: unknown, _y: unknown, ev: { stopPropagation(): void }) => {
      ev.stopPropagation();
      saveQuality(loadQuality() === 'high' ? 'low' : 'high');
      refreshQuality();
      sfx.play('click');
    });

    // Character gallery.
    const met = loadMet();
    const galleryLabel = this.add
      .text(16, height - 14, `Gallery · met ${GALLERY.filter((g) => met.has(g.id)).length} of ${GALLERY.length}  (G)`, { fontFamily: FONT, fontSize: '16px', color: '#ffe27a' })
      .setOrigin(0, 1)
      .setInteractive({ useHandCursor: true });
    const openGallery = () => {
      sfx.unlock();
      sfx.play('click');
      this.scene.start('Gallery');
    };
    galleryLabel.on('pointerdown', (_p: unknown, _x: unknown, _y: unknown, ev: { stopPropagation(): void }) => {
      ev.stopPropagation(); // don't also start the game
      openGallery();
    });
    this.input.keyboard?.on('keydown-G', openGallery);

    const begin = () => {
      sfx.unlock();
      sfx.play('click');
      this.scene.start('Game', FRESH_RUN);
    };
    this.input.once('pointerdown', begin);
    this.input.keyboard?.once('keydown-ENTER', begin);
    this.input.keyboard?.on('keydown-M', () => {
      sfx.unlock();
      sfx.toggleMute();
      refreshSound();
    });
  }
}
