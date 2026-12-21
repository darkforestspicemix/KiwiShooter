import Phaser from 'phaser';

export interface GameOverData {
  score: number;
  kills: number;
}

/** Overlay shown on top of the frozen Game scene. Click or press R to restart. */
export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  create(data: GameOverData): void {
    const { width, height } = this.scale;
    this.input.setDefaultCursor('default');
    this.add.rectangle(0, 0, width, height, 0x000000, 0.6).setOrigin(0, 0);
    this.add
      .text(width / 2, height / 2 - 50, 'The kiwi has fallen', { fontFamily: 'sans-serif', fontSize: '40px', color: '#ffffff' })
      .setOrigin(0.5);
    this.add
      .text(width / 2, height / 2 + 5, `Score ${data.score}  ·  Predators stopped ${data.kills}`, {
        fontFamily: 'sans-serif',
        fontSize: '20px',
        color: '#cfe8b8',
      })
      .setOrigin(0.5);
    this.add
      .text(width / 2, height / 2 + 55, 'Click or press R to try again', { fontFamily: 'sans-serif', fontSize: '18px', color: '#ffffff' })
      .setOrigin(0.5);

    const restart = () => {
      this.scene.stop();
      this.scene.get('Game').scene.restart();
    };
    // Small delay so the click/shot that was held at death doesn't restart instantly.
    this.time.delayedCall(400, () => {
      this.input.once('pointerdown', restart);
      this.input.keyboard?.once('keydown-R', restart);
    });
  }
}
