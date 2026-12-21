import Phaser from 'phaser';
import { sfx } from '../audio/sfx';

/** Overlay on top of the frozen Game scene. The game's own clock stops, so no timer runs on while paused. */
export class PauseScene extends Phaser.Scene {
  constructor() {
    super('Pause');
  }

  create(): void {
    const { width, height } = this.scale;
    const text = (y: number, s: string, size: number, color = '#ffffff') =>
      this.add.text(width / 2, y, s, { fontFamily: 'sans-serif', fontSize: `${size}px`, color }).setOrigin(0.5);
    this.input.setDefaultCursor('default');
    this.add.rectangle(0, 0, width, height, 0x000000, 0.55).setOrigin(0, 0);
    // Solid panel, so frozen banners underneath don't show through the text.
    this.add.rectangle(width / 2, height / 2, 560, 170, 0x0b1a08, 0.95).setStrokeStyle(2, 0x6fd04a, 0.4);
    text(height / 2 - 40, 'Paused', 44);
    text(height / 2 + 15, 'Esc or P to resume  ·  Q to quit to the menu', 18, '#cfe8b8');
    const sound = text(height / 2 + 45, '', 16, '#cfe8b8');
    const refresh = () => sound.setText(sfx.muted ? 'Sound off (M)' : 'Sound on (M)');
    refresh();

    const kb = this.input.keyboard!;
    const resume = () => {
      this.scene.stop();
      this.scene.resume('Game');
      this.scene.get('Game').input.setDefaultCursor('none');
    };
    kb.once('keydown-ESC', resume);
    kb.once('keydown-P', resume);
    kb.once('keydown-Q', () => {
      this.scene.stop('Game');
      this.scene.start('Menu');
    });
    kb.on('keydown-M', () => {
      sfx.toggleMute();
      refresh();
    });
  }
}
