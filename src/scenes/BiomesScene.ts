import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { CHAPTERS } from '../config/chapters';
import { num, t } from '../i18n';
import { bestSlot, readBest } from '../systems/bestScore';
import { loadDifficulty } from '../systems/difficulty';
import { backdrop, body, C, embers, heading, INK, panel, rule, sides } from '../ui/theme';
import { isTouch } from '../view/stage';
import { launch, resumeLaunch } from './launch';
import { backAndLevel, choiceHeight, relayout } from './overlay';

const W = 300;
const H = 230;
const GAP = 20;
const COLS = 5;
/** Behind the name and the best score. */
const STRIP = 78;

/** Pick any map and play just that one: five waves from the easiest up, the boss last. */
export class BiomesScene extends Phaser.Scene {
  constructor() {
    super('Biomes');
  }

  create(): void {
    const { width, height } = this.scale;
    this.input.setDefaultCursor('default');
    backdrop(this, 0.72);
    embers(this, 200);

    const rows = Math.ceil(CHAPTERS.length / COLS);
    const bottom = choiceHeight() + 28;
    const edge = sides(24);
    const room = { w: width - edge.left - edge.right, h: height - 118 - bottom };
    const k = Math.min(1.25, room.w / (COLS * (W + GAP) - GAP), room.h / (rows * (H + GAP) - GAP));
    const top = 106 + Math.max(0, (room.h - (rows * (H + GAP) - GAP) * k) / 2);
    const cx = edge.left + room.w / 2;
    const title = heading(this, cx, top - 62, t('BIOMES'), 60, C.bone, { letterSpacing: 5 }).setOrigin(0.5);
    rule(this, cx, top - 26, 640, 'centre');

    const say = (text: string) => title.setText(text);
    const readyAt = Date.now() + 200; // the tap that opened this screen doesn't start a game
    const start = (chapter: number) => {
      if (Date.now() < readyAt) return;
      sfx.unlock();
      sfx.play('click');
      launch(this, { fresh: true, mode: 'biome', chapter }, say);
    };
    const bests = CHAPTERS.map((_, i) => {
      const x = cx + ((i % COLS) - (COLS - 1) / 2) * (W + GAP) * k;
      return this.card(i, x, top + (H / 2 + Math.floor(i / COLS) * (H + GAP)) * k, k, () => start(i));
    });
    const showBests = () => bests.forEach((b, i) => b.setText(bestOf(i)));
    showBests();

    backAndLevel(this, height - bottom + 6, showBests);
    ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'ZERO'].forEach((key, i) => this.input.keyboard?.on(`keydown-${key}`, () => start(i)));
    this.cameras.main.fadeIn(250, 5, 12, 12);
    // The pictures of the maps are only needed here.
    const missing = CHAPTERS.filter((c) => !this.textures.exists(`biome-${c.id}`));
    if (missing.length) {
      this.load.setPath(`${import.meta.env.BASE_URL}art/`);
      for (const c of missing) this.load.image(`biome-${c.id}`, `biome-${c.id}.webp`);
      this.load.start();
    }
    relayout(this);
    resumeLaunch(this, say);
  }

  /** Draws a card; returns the text for its best result. */
  private card(i: number, x: number, y: number, k: number, onPick: () => void): Phaser.GameObjects.Text {
    const map = CHAPTERS[i];
    const g = this.add.graphics();
    panel(g, -W / 2, -H / 2, W, H, { alpha: 0.9, edgeAlpha: 0.4, corner: 16 });
    const box = this.add.container(x, y, [g]).setScale(k);
    const strip = this.add.graphics();
    const draw = (hot: boolean) => {
      strip.clear();
      strip.fillStyle(INK, hot ? 0.92 : 0.8).fillRect(-W / 2 + 8, H / 2 - 8 - STRIP, W - 16, STRIP);
      strip.lineStyle(hot ? 3 : 2, map.portalColor, hot ? 1 : 0.65).strokeRect(-W / 2 + 8, -H / 2 + 8, W - 16, H - 16);
    };
    draw(false);
    const name = heading(this, 0, H / 2 - STRIP + 15, t(map.name).toUpperCase(), 36, C.gold, { letterSpacing: 1 }).setOrigin(0.5);
    name.setScale(Math.min(1, (W - 34) / name.width));
    const best = heading(this, 0, H / 2 - 27, '', 24, C.moss, { letterSpacing: 1 }).setOrigin(0.5);
    box.add([strip, name, best]);
    if (!isTouch()) box.add(body(this, W / 2 - 24, -H / 2 + 26, `${(i + 1) % 10}`, 24, C.bone, { fontStyle: '700' }).setOrigin(0.5).setShadow(0, 1, '#000000', 4, false, true));

    const picture = `biome-${map.id}`;
    const show = () => {
      const img = this.add.image(0, 0, picture);
      box.addAt(img.setDisplaySize(W - 16, H - 16), 1);
    };
    if (this.textures.exists(picture)) show();
    else {
      const event = `filecomplete-image-${picture}`;
      this.load.once(event, show);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.load.off(event, show));
    }

    box.setSize(W, H).setInteractive({ useHandCursor: true });
    box.on('pointerover', () => (draw(true), this.tweens.add({ targets: box, scale: k * 1.04, duration: 110 })));
    box.on('pointerout', () => (draw(false), this.tweens.add({ targets: box, scale: k, duration: 110 })));
    box.on('pointerdown', onPick);
    return best;
  }
}

function bestOf(chapter: number): string {
  const best = readBest(loadDifficulty(), undefined, bestSlot('biome', chapter));
  return best ? t('BEST  {score}', { score: num(best) }) : t('NOT PLAYED YET');
}
