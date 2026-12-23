import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { backdrop, body, C, embers, FONT, gild, heading, rule } from '../ui/theme';
import { stats } from './GameOverScene';
import { choices, playAgain, toMenu } from './overlay';

export interface PrizeData {
  score: number;
  kills: number;
  wave: number;
  upgrades: number;
  /** Label of the difficulty it was won on. */
  difficulty: string;
  best: number;
  newBest: boolean;
}

/** The end of the game: the last boss is beaten. */
export class PrizeScene extends Phaser.Scene {
  constructor() {
    super('Prize');
  }

  create(data: PrizeData): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    this.input.setDefaultCursor('default');
    const art = backdrop(this, 0.62);
    if (art) this.tweens.add({ targets: art, scale: art.scale * 1.06, duration: 20000, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    embers(this, 25); // a whole sky of them
    const shade = this.add.graphics();
    shade.fillGradientStyle(0x050c0c, 0x050c0c, 0x050c0c, 0x050c0c, 0, 0, 0.92, 0.92).fillRect(0, height * 0.25, width, height * 0.75);

    const y = height / 2 - 40;
    const real = this.textures.exists('icon-trophy');
    const trophy = this.add.image(cx, y - 215, real ? 'icon-trophy' : 'trophy').setScale(0);
    this.tweens.add({ targets: trophy, scale: real ? 230 / trophy.height : 1.25, duration: 700, ease: 'Back.Out' });
    heading(this, cx, y - 92, `AWARDED: THE GOLDEN KIWI  ·  ${data.difficulty}`, 26, C.gold, { letterSpacing: 5 }).setOrigin(0.5);
    const size = Math.round(Math.min(84, width / 14));
    gild(this.add.text(cx, y - 28, 'YOU SAVED THE BUSH', { fontFamily: FONT.title, fontSize: `${size}px`, padding: { x: 10, y: 8 } }).setOrigin(0.5));
    rule(this, cx, y + 34, 760, 'centre');
    stats(this, cx, y + 54, [
      ['SCORE', data.score.toLocaleString('en')],
      [data.newBest ? 'NEW BEST' : 'BEST', data.best.toLocaleString('en')],
      ['WAVES', `${data.wave}`],
      ['PREDATORS', `${data.kills}`],
      ['UPGRADES', `${data.upgrades}`],
    ]);
    rule(this, cx, y + 146, 760, 'centre');
    body(this, cx, y + 170, data.difficulty === 'HARD' ? 'The forest is loud again tonight.' : 'The forest is loud again tonight. Ready for a harder one?', 21, C.dim).setOrigin(0.5);
    choices(this, y + 206, [
      { label: 'PLAY AGAIN', key: 'R', code: 'R', run: () => playAgain(this) },
      { label: 'MENU', key: 'ESC', code: 'ESC', run: () => toMenu(this) },
    ], 800);
    sfx.play('victory');
  }
}
