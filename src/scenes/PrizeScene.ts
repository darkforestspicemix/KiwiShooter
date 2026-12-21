import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { FRESH_RUN } from '../systems/run';

export interface PrizeData {
  score: number;
  kills: number;
  wave: number;
  upgrades: number;
  best: number;
  newBest: boolean;
}

const FONT = 'sans-serif';

/** The end of the game: the last boss is beaten. */
export class PrizeScene extends Phaser.Scene {
  constructor() {
    super('Prize');
  }

  create(data: PrizeData): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    this.input.setDefaultCursor('default');
    this.add.rectangle(0, 0, width, height, 0x06120a, 0.88).setOrigin(0, 0);

    // Confetti in bush colours and gold.
    this.add.particles(0, -10, 'spark', {
      x: { min: 0, max: width },
      speedY: { min: 80, max: 200 },
      speedX: { min: -40, max: 40 },
      lifespan: 4500,
      scale: { min: 0.6, max: 1.4 },
      tint: [0xffd23f, 0x6fd04a, 0xff7a3a, 0x6fd0ff, 0xffffff],
      frequency: 40,
      rotate: { min: 0, max: 360 },
    });

    let y = height / 2 - 230;
    const trophy = this.add.image(cx, y + 70, 'trophy').setScale(0);
    this.tweens.add({ targets: trophy, scale: 1.6, duration: 700, ease: 'Back.Out' });
    this.tweens.add({ targets: trophy, angle: { from: -4, to: 4 }, yoyo: true, repeat: -1, duration: 900, ease: 'Sine.InOut', delay: 700 });
    y += 170;
    const big = (t: string, size: number, color = '#ffffff') =>
      this.add.text(cx, y, t, { fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#0b1a08', strokeThickness: 6 }).setOrigin(0.5);
    big('You saved the bush!', 46);
    y += 48;
    big('Awarded: the Golden Kiwi', 22, '#ffd23f');
    y += 52;
    const lines = [
      `Score ${data.score}${data.newBest ? '  ·  New best!' : `  ·  Best ${data.best}`}`,
      `Waves survived ${data.wave}  ·  Predators stopped ${data.kills}  ·  Upgrades ${data.upgrades}`,
    ];
    for (const l of lines) {
      this.add.text(cx, y, l, { fontFamily: FONT, fontSize: '19px', color: '#cfe8b8' }).setOrigin(0.5);
      y += 30;
    }
    y += 24;
    this.add.text(cx, y, 'Click or press R to play again  ·  Esc for the menu', { fontFamily: FONT, fontSize: '18px', color: '#ffffff' }).setOrigin(0.5);

    sfx.play('victory');

    const again = () => {
      this.scene.stop();
      this.scene.get('Game').scene.restart(FRESH_RUN);
    };
    // Ignore input briefly (real time, frame-rate independent) so a held fire button doesn't skip this.
    const readyAt = Date.now() + 800;
    const when = (fn: () => void) => () => Date.now() >= readyAt && fn();
    this.input.on('pointerdown', when(again));
    this.input.keyboard?.on('keydown-R', when(again));
    this.input.keyboard?.on(
      'keydown-ESC',
      when(() => {
        this.scene.stop('Game');
        this.scene.start('Menu');
      }),
    );
  }
}
