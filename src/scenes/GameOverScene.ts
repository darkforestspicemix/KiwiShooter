import Phaser from 'phaser';

export interface GameOverData {
  score: number;
  kills: number;
  wave: number;
  best: number;
  newBest: boolean;
}

/** Overlay shown on top of the frozen Game scene. Click or press R to restart. */
export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  create(data: GameOverData): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;
    const text = (y: number, s: string, size: number, color = '#ffffff') =>
      this.add.text(cx, y, s, { fontFamily: 'sans-serif', fontSize: `${size}px`, color }).setOrigin(0.5);

    this.input.setDefaultCursor('default');
    this.add.rectangle(0, 0, width, height, 0x000000, 0.6).setOrigin(0, 0);
    text(cy - 70, 'The kiwi has fallen', 40);
    text(cy - 15, `Reached wave ${data.wave}  ·  Predators stopped ${data.kills}`, 20, '#cfe8b8');
    const isBest = data.newBest;
    text(cy + 20, `Score ${data.score}  ·  ${isBest ? 'New best!' : `Best ${data.best}`}`, 20, isBest ? '#ffe27a' : '#cfe8b8');
    text(cy + 70, 'Click or press R to try again  ·  Esc for the menu', 18);

    const restart = () => {
      this.scene.stop();
      this.scene.get('Game').scene.restart();
    };
    // Small delay so the click/shot that was held at death doesn't restart instantly.
    this.time.delayedCall(400, () => {
      this.input.once('pointerdown', restart);
      this.input.keyboard?.once('keydown-R', restart);
      this.input.keyboard?.once('keydown-ESC', () => {
        this.scene.stop('Game');
        this.scene.start('Menu');
      });
    });
  }
}
