import Phaser from 'phaser';
import { body, C, heading, rule } from '../ui/theme';
import { DIFFICULTIES, easierThan, type RetryFrom } from '../config/difficulty';
import { saveDifficulty } from '../systems/difficulty';
import { retryRun, type RunState, type WaveCheckpoint } from '../systems/run';
import { CHAPTERS } from '../config/chapters';
import { choices, playAgain, relayout, toMenu } from './overlay';
import { num, t } from '../i18n';
import { roundNumber, roundsOf } from '../config/modes';
import { raceTime } from '../systems/goals';

export interface GameOverData {
  score: number;
  kills: number;
  wave: number;
  best: number;
  newBest: boolean;
  /** The state the map was entered with, and the state when this wave began: a retry starts from one of them. */
  run: RunState;
  checkpoint: WaveCheckpoint;
}

/** Overlay shown on top of the frozen Game scene. */
export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  create(data: GameOverData): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;
    this.input.setDefaultCursor('default');
    const d = DIFFICULTIES[data.run.difficulty];
    const { mode, chapter } = data.run;
    const race = mode === 'bossRush';
    const round = roundNumber(mode, chapter, data.wave);
    const again = race ? t('the same boss again, while the clock keeps running.') : null;
    const from: Record<RetryFrom, string> = {
      wave: again ?? (mode === 'campaign' ? t('try again from wave {wave}.', { wave: data.checkpoint.wave }) : t('try again from round {n}.', { n: round })),
      map: again ?? t('try again from the start of {map}.', { map: t(CHAPTERS[data.run.chapter].name) }),
      start: t('try again from the very beginning.'),
    };
    const shade = this.add.graphics();
    shade.fillGradientStyle(0x1a0705, 0x1a0705, 0x050c0c, 0x050c0c, 0.72, 0.72, 0.94, 0.94).fillRect(0, 0, width, height);

    heading(this, cx, cy - 178, t('THE BUSH FALLS SILENT'), 24, C.ember, { letterSpacing: 5 }).setOrigin(0.5);
    heading(this, cx, cy - 122, t('THE KIWI HAS FALLEN'), 84, C.bone, { letterSpacing: 3 }).setOrigin(0.5);
    rule(this, cx, cy - 72, 620, 'centre');
    stats(this, cx, cy - 46, [
      ...(race
        ? ([[t('TIME'), raceTime(data.run.fightMs)], [t('BEST'), data.best ? raceTime(data.best) : '–'], [t('BOSS'), `${round} / ${CHAPTERS.length}`]] as [string, string][])
        : ([[t('SCORE'), num(data.score)], [t(data.newBest ? 'NEW BEST' : 'BEST'), num(data.best)], mode === 'campaign' ? [t('WAVE'), `${data.wave}`] : [t('ROUND'), `${round} / ${roundsOf(mode, 0).length * CHAPTERS.length}`]] as [string, string][])),
      [t('PREDATORS STOPPED'), `${data.kills}`],
    ]);
    rule(this, cx, cy + 52, 620, 'centre');
    body(this, cx, cy + 78, `${t(d.label)}: ${from[d.retry]}`, 20, C.dim).setOrigin(0.5);
    const easier = easierThan(d.id);
    choices(this, cy + 112, [
      { label: t('TRY AGAIN'), key: 'R', code: 'R', run: () => playAgain(this, retryRun(data.run, data.checkpoint)) },
      ...(easier
        ? [{
            label: t('SWITCH TO {level}', { level: t(DIFFICULTIES[easier].label) }),
            key: 'E',
            code: 'E',
            run: () => {
              saveDifficulty(easier);
              playAgain(this, retryRun(data.run, data.checkpoint, easier)); // carries on from here, not from the beginning
            },
          }]
        : []),
      { label: t('MENU'), key: 'ESC', code: 'ESC', run: () => toMenu(this) },
    ], 400);
    this.cameras.main.fadeIn(350, 20, 6, 4);
    relayout(this, data);
  }
}

/** A row of numbers with small labels. */
export function stats(s: Phaser.Scene, cx: number, y: number, items: [string, string][]): void {
  const w = 160;
  items.forEach(([label, value], i) => {
    const x = cx + (i - (items.length - 1) / 2) * w;
    heading(s, x, y, value, 46, i === 0 ? C.gold : C.bone).setOrigin(0.5, 0);
    heading(s, x, y + 50, label, 17, C.dim, { letterSpacing: 1 }).setOrigin(0.5, 0);
  });
}
