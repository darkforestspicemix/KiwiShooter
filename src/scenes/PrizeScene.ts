import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { backdrop, body, C, embers, FONT, gild, heading, rule } from '../ui/theme';
import { stats } from './GameOverScene';
import { choiceHeight, choices, playAgain, relayout, toMenu } from './overlay';
import { num, t } from '../i18n';
import { isJourney, MODES, roundsOf, type ModeId } from '../config/modes';
import { CHAPTERS, STAGES } from '../config/chapters';
import { raceTime } from '../systems/goals';

export interface PrizeData {
  mode: ModeId;
  /** The map it ended on. */
  chapter: number;
  score: number;
  kills: number;
  goalsWon: number;
  /** Time spent fighting: the marathon's result. */
  ms: number;
  upgrades: number;
  /** Label of the difficulty it was won on. */
  difficulty: string;
  best: number;
  newBest: boolean;
  /** Shown again after the window changed size: no second fanfare. */
  again?: boolean;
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

    // The whole block is 645 high with a full-size trophy; on a low screen the trophy gives way.
    const cup = Phaser.Math.Clamp(height - 415 - (choiceHeight() - 52), 110, 230);
    const y = height / 2 - 40 - (230 - cup) * 0.3;
    const real = this.textures.exists('icon-trophy');
    const trophy = this.add.image(cx, y - 100 - cup / 2, real ? 'icon-trophy' : 'trophy').setScale(0);
    this.tweens.add({ targets: trophy, scale: real ? cup / trophy.height : cup / 184, duration: 700, ease: 'Back.Out' });
    const mode = isJourney(data.mode) ? undefined : MODES.find((m) => m.id === data.mode);
    const goals = STAGES * roundsOf(data.mode, 0).filter((r) => r.goal).length;
    const race = data.mode === 'bossRush';
    const map = data.mode === 'biome' ? CHAPTERS[data.chapter] : null; // one biome by itself
    const won = mode?.name ?? map?.name;
    heading(this, cx, y - 92, won ? `${t(won).toUpperCase()}  ·  ${t(data.difficulty)}` : t('AWARDED: THE GOLDEN KIWI  ·  {level}', { level: t(data.difficulty) }), 26, C.gold, { letterSpacing: 5 }).setOrigin(0.5);
    const size = Math.round(Math.min(84, width / 14));
    gild(this.add.text(cx, y - 28, t(map ? 'BIOME SAVED' : 'YOU SAVED THE BUSH'), { fontFamily: FONT.title, fontSize: `${size}px`, padding: { x: 10, y: 8 } }).setOrigin(0.5));
    rule(this, cx, y + 34, 760, 'centre');
    stats(this, cx, y + 54, [
      race ? [t('TIME'), raceTime(data.ms)] : [t('SCORE'), num(data.score)],
      [t(data.newBest ? 'NEW BEST' : 'BEST'), race ? raceTime(data.best) : num(data.best)],
      map ? [t('TIME'), raceTime(data.ms)] : goals ? [t('GOALS'), `${data.goalsWon} / ${goals}`] : [t('BOSSES'), `${STAGES}`],
      [t('PREDATORS'), `${data.kills}`],
      [t('UPGRADES'), `${data.upgrades}`],
    ]);
    rule(this, cx, y + 146, 760, 'centre');
    body(this, cx, y + 170, t(map ? 'Five waves behind you. Where to next?' : data.difficulty === 'HARD' ? 'The forest is loud again tonight.' : 'The forest is loud again tonight. Ready for a harder one?'), 21, C.dim).setOrigin(0.5);
    choices(this, y + 206, [
      { label: t('PLAY AGAIN'), key: 'R', code: 'R', run: () => playAgain(this, { fresh: true, mode: data.mode, chapter: map ? data.chapter : 0 }) },
      ...(map ? [{ label: t('BIOMES'), key: 'N', code: 'N', run: () => toMenu(this, 'Biomes') }] : []),
      { label: t('MENU'), key: 'ESC', code: 'ESC', run: () => toMenu(this) },
    ], 800);
    if (!data.again) sfx.play('victory');
    relayout(this, { ...data, again: true });
  }
}
