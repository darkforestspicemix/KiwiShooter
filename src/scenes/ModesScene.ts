import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { DIFFICULTIES, nextDifficulty } from '../config/difficulty';
import { MODES, type ModeDef } from '../config/modes';
import { num, t } from '../i18n';
import { readBest } from '../systems/bestScore';
import { loadDifficulty, saveDifficulty } from '../systems/difficulty';
import { raceTime } from '../systems/goals';
import { backdrop, body, button, C, embers, heading, INK, panel, rule } from '../ui/theme';
import { isTouch } from '../view/stage';
import { launch, resumeLaunch } from './launch';
import { choiceHeight, relayout } from './overlay';

const W = 290;
const H = 480;
const GAP = 22;
const PIC = 172;

/** Pick a mode: one card each, with the best result so far on the chosen difficulty. */
export class ModesScene extends Phaser.Scene {
  constructor() {
    super('Modes');
  }

  create(): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    this.input.setDefaultCursor('default');
    backdrop(this, 0.68);
    embers(this, 200);

    const bottom = choiceHeight() + 28;
    const k = Math.min(1.25, (width - 48) / (MODES.length * (W + GAP) - GAP), (height - 118 - bottom) / H);
    const top = 106 + Math.max(0, (height - 118 - bottom - H * k) / 2);
    const title = heading(this, cx, top - 62, t('GAME MODES'), 60, C.bone, { letterSpacing: 5 }).setOrigin(0.5);
    rule(this, cx, top - 26, 640, 'centre');
    const say = (text: string) => title.setText(text);

    const start = (m: ModeDef) => {
      if (Date.now() < readyAt) return;
      sfx.unlock();
      sfx.play('click');
      launch(this, { fresh: true, mode: m.id }, say);
    };
    const readyAt = Date.now() + 200; // the tap that opened this screen doesn't start a game
    const bests = MODES.map((m, i) => this.card(m, i, cx + (i - (MODES.length - 1) / 2) * (W + GAP) * k, top + (H * k) / 2, k, () => start(m)));
    const showBests = () => MODES.forEach((m, i) => bests[i].setText(bestOf(m)));
    showBests();

    const levelText = () => t('DIFFICULTY   {level}', { level: t(DIFFICULTIES[loadDifficulty()].label) });
    const nextLevel = () => {
      sfx.unlock();
      sfx.play('click');
      saveDifficulty(nextDifficulty(loadDifficulty()));
      level.setLabel(levelText());
      showBests();
    };
    const back = () => {
      sfx.play('click');
      this.scene.start('Menu');
    };
    const [bw, y] = [Math.min(340, (width - 64) / 2), height - bottom + 6];
    button(this, cx - bw - 8, y, bw, choiceHeight(), t('BACK'), 'ESC', back);
    const level = button(this, cx + 8, y, bw, choiceHeight(), levelText(), 'D', nextLevel);

    const kb = this.input.keyboard;
    kb?.on('keydown-ESC', back);
    kb?.on('keydown-D', nextLevel);
    ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX'].forEach((key, i) => kb?.on(`keydown-${key}`, () => start(MODES[i])));
    this.cameras.main.fadeIn(250, 5, 12, 12);
    relayout(this);
    resumeLaunch(this, say);
  }

  /** Draws a card; returns the text for its best result. */
  private card(m: ModeDef, i: number, x: number, y: number, k: number, onPick: () => void): Phaser.GameObjects.Text {
    const g = this.add.graphics();
    const draw = (hot: boolean) => {
      g.clear();
      panel(g, -W / 2, -H / 2, W, H, { alpha: hot ? 0.96 : 0.82, edgeAlpha: hot ? 0.95 : 0.4, corner: 16 });
      g.fillStyle(INK, 0.55).fillRect(-W / 2 + 12, -H / 2 + 12, W - 24, PIC);
    };
    draw(false);
    const parts: Phaser.GameObjects.GameObject[] = [g];
    if (this.textures.exists(m.picture)) {
      const img = this.add.image(0, -H / 2 + 12 + PIC / 2, m.picture);
      if (m.picture.startsWith('portrait-')) {
        // Portraits fill the frame; icons stand in it.
        const s = Math.max((W - 24) / img.width, PIC / img.height);
        const [cw, ch] = [(W - 24) / s, PIC / s];
        img.setScale(s).setCrop((img.width - cw) / 2, (img.height - ch) / 2, cw, ch);
      } else img.setScale((PIC - 14) / Math.max(img.width, img.height));
      parts.push(img);
    }
    const name = heading(this, 0, -H / 2 + PIC + 40, t(m.name).toUpperCase(), 34, C.gold, { letterSpacing: 1 }).setOrigin(0.5);
    name.setScale(Math.min(1, (W - 28) / name.width));
    parts.push(name);
    parts.push(body(this, 0, -H / 2 + PIC + 64, t(m.blurb), 26, C.bone, { align: 'center', wordWrap: { width: W - 34 }, lineSpacing: -1 }).setOrigin(0.5, 0));
    const best = heading(this, 0, H / 2 - 24, '', 23, C.moss, { letterSpacing: 1 }).setOrigin(0.5);
    parts.push(best);
    if (!isTouch()) parts.push(body(this, W / 2 - 24, -H / 2 + 28, `${i + 1}`, 22, C.gold, { fontStyle: '700' }).setOrigin(0.5));
    const box = this.add.container(x, y, parts).setSize(W, H).setScale(k).setInteractive({ useHandCursor: true });
    box.on('pointerover', () => (draw(true), this.tweens.add({ targets: box, scale: k * 1.03, duration: 110 })));
    box.on('pointerout', () => (draw(false), this.tweens.add({ targets: box, scale: k, duration: 110 })));
    box.on('pointerdown', onPick);
    return best;
  }
}

function bestOf(m: ModeDef): string {
  const best = readBest(loadDifficulty(), undefined, m.id);
  if (!best) return t('NOT PLAYED YET');
  return m.id === 'bossRush' ? t('BEST TIME  {time}', { time: raceTime(best) }) : t('BEST  {score}', { score: num(best) });
}
