import Phaser from 'phaser';
import type { Kiwi } from '../entities/Kiwi';
import type { Weapon } from '../weapons/Weapon';
import type { WaveManager } from '../systems/waves';
import type { Enemy } from '../entities/Enemy';
import { body, C, heading, INK } from './theme';
import { num, t } from '../i18n';
import type { GoalHud } from '../goals/GoalRun';
import { clock, raceTime } from '../systems/goals';
import { isTouch, stage } from '../view/stage';

type Obj = Phaser.GameObjects.Rectangle | Phaser.GameObjects.Text | Phaser.GameObjects.Graphics | Phaser.GameObjects.Image;

/** Size of the portrait beside a banner. */
const FACE = { w: 200, h: 156 };

/** A goal as the HUD shows it. */
export interface GoalLine {
  title: string;
  msLeft: number;
  hud: GoalHud;
}

/** Fixed-to-camera health, weapon, score, wave and boss readouts, and the centre banners. */
export class Hud {
  private bar: Phaser.GameObjects.Graphics;
  private healthText: Phaser.GameObjects.Text;
  private weaponText: Phaser.GameObjects.Text;
  private scoreLabel: Phaser.GameObjects.Text;
  private scoreText: Phaser.GameObjects.Text;
  private waveText: Phaser.GameObjects.Text;
  private waveSub: Phaser.GameObjects.Text;
  private bannerBack: Phaser.GameObjects.Graphics;
  private banner: Phaser.GameObjects.Text;
  private subBanner: Phaser.GameObjects.Text;
  /** Who the banner is about: a framed portrait beside the words. */
  private face: Phaser.GameObjects.Image;
  private frame: Phaser.GameObjects.Rectangle;
  private hint: Phaser.GameObjects.Text;
  private bossBar: Phaser.GameObjects.Graphics;
  private fpsText: Phaser.GameObjects.Text;
  private bossName: Phaser.GameObjects.Text;
  private goalBar: Phaser.GameObjects.Graphics;
  private goalText: Phaser.GameObjects.Text;
  private goalIcons: Phaser.GameObjects.Image[] = [];
  /** Health shown by the pale trail behind the bar: catches up slowly, so a hit is easy to read. */
  private trail = 1;
  private bossTrail = 1;
  private last = 0;
  /** The kiwi's portrait, and where it sits when nothing pushes the panel in from the edge. */
  private kiwi: { img: Phaser.GameObjects.Image; x: number; y: number } | null = null;

  constructor(private scene: Phaser.Scene) {
    const fixed = <T extends Obj>(o: T, depth = 100) => o.setScrollFactor(0).setDepth(depth) as T;
    this.bar = fixed(scene.add.graphics());
    if (scene.textures.exists('portrait-kiwi')) {
      // The kiwi's face, cropped from its portrait, in the corner of the health panel.
      const p = fixed(scene.add.image(0, 0, 'portrait-kiwi'), 101);
      const size = Math.round(p.width * 0.34);
      const [cx, cy] = [Math.round(p.width * 0.31), Math.round(p.height * 0.08)];
      p.setCrop(cx, cy, size, size).setOrigin(0, 0).setScale(60 / size);
      this.kiwi = { img: p, x: 20 - (cx * 60) / size, y: 20 - (cy * 60) / size };
    }
    this.healthText = fixed(heading(scene, 94, 21, '', 19), 102);
    this.weaponText = fixed(heading(scene, 94, 58, '', 21, C.gold), 101);
    this.scoreLabel = fixed(heading(scene, 0, 16, t('SCORE'), 17, C.dim, { letterSpacing: 2 }).setOrigin(1, 0));
    this.scoreText = fixed(heading(scene, 0, 31, '', 38, C.bone).setOrigin(1, 0));
    this.waveText = fixed(heading(scene, 0, 12, '', 34, C.bone, { letterSpacing: 2 }).setOrigin(0.5, 0));
    this.waveSub = fixed(body(scene, 0, 46, '', 18, C.dim).setOrigin(0.5, 0));
    this.bannerBack = fixed(scene.add.graphics().setAlpha(0), 99);
    this.banner = fixed(heading(scene, 0, 0, '', 66, C.bone, { letterSpacing: 3 }).setOrigin(0.5).setAlpha(0));
    this.subBanner = fixed(body(scene, 0, 0, '', 24, C.gold, { fontStyle: '700' }).setOrigin(0.5).setAlpha(0));
    this.face = fixed(scene.add.image(0, 0, '__DEFAULT').setAlpha(0), 101);
    this.frame = fixed(scene.add.rectangle(0, 0, 10, 10).setStrokeStyle(2, 0xc79a5b).setAlpha(0), 102);
    const hint = isTouch()
      ? t('Left thumb: walk  ·  Right thumb: drag to aim, tap to shoot the nearest')
      : t('WASD move  ·  mouse aim, hold to fire  ·  1 2 3 or wheel switch  ·  Space dodge  ·  E Kiwi Call  ·  V 2D/3D  ·  F fps');
    this.hint = fixed(body(scene, 16, 0, hint, isTouch() ? 21 : 17, C.bone, isTouch() ? { align: 'center', wordWrap: { width: 480 }, backgroundColor: 'rgba(11,20,19,0.6)', padding: { x: 14, y: 6 } } : {}).setOrigin(0.5, 1));
    this.bossBar = fixed(scene.add.graphics());
    this.fpsText = fixed(body(scene, 0, 74, '', 16, C.dim).setOrigin(1, 0));
    this.bossName = fixed(heading(scene, 0, 76, '', 24, C.bone, { letterSpacing: 2 }).setOrigin(0.5, 0));
    this.goalBar = fixed(scene.add.graphics());
    this.goalText = fixed(heading(scene, 0, 82, '', 24, C.bone, { letterSpacing: 1 }).setOrigin(0.5, 0), 102);
    // Controls hint: visible at the start of a run, then gets out of the way.
    scene.tweens.add({ targets: this.hint, alpha: 0, delay: 15000, duration: 1500 });
  }

  /** `race`: the marathon's clock, shown instead of the score. */
  update(kiwi: Kiwi, weapon: Weapon, waves: WaveManager, score: number, now: number, goal: GoalLine | null = null, race: number | null = null, round: string = t('WAVE {wave}', { wave: waves.wave })): void {
    const { width, height } = this.scene.scale;
    const dt = Phaser.Math.Clamp(now - this.last, 0, 100);
    this.last = now;
    const pct = Phaser.Math.Clamp(kiwi.health.fraction, 0, 1);
    this.trail = pct > this.trail ? pct : Math.max(pct, this.trail - dt * 0.0006);

    // Phones: clear of the notch, and of the pause button in the corner.
    const { safe } = stage();
    const left = Math.max(0, safe.left - 14);
    const down = safe.top;
    const right = isTouch() ? Math.max(safe.right, 18) + 84 : 0;
    this.kiwi?.img.setPosition(this.kiwi.x + left, this.kiwi.y + down);
    this.healthText.setPosition(94 + left, 21 + down);
    this.weaponText.setPosition(94 + left, 58 + down);

    const g = this.bar;
    g.clear();
    // Health panel: a dark plate that fades to the right.
    g.fillGradientStyle(INK, INK, INK, INK, 0.85, 0, 0.85, 0).fillRect(14 + left, 14 + down, 380, 72);
    g.lineStyle(1.5, 0xc79a5b, 0.7).strokeRect(19.5 + left, 19.5 + down, 61, 61);
    bar(g, 94 + left, 40 + down, 250, 14, pct, this.trail, pct > 0.3 ? [0xb8d86a, 0x5f8f2c] : [0xff8a5c, 0xb02a18], 10);
    if (pct <= 0.3 && pct > 0) g.lineStyle(2, 0xff5a34, 0.4 + 0.4 * Math.sin(now / 130)).strokeRect(92 + left, 38 + down, 254, 18);
    this.healthText.setText(`${Math.max(0, Math.ceil(kiwi.health.current))} / ${kiwi.health.max}`);
    this.weaponText.setText(t(weapon.stats.name).toUpperCase());

    // Soft dark behind the score and the wave, so they read over snow too.
    g.fillGradientStyle(INK, INK, INK, INK, 0, 0.8, 0, 0.8).fillRect(width - 260 - right, 12, 260, 62);
    g.fillGradientStyle(INK, INK, INK, INK, 0, 0.75, 0, 0.75).fillRect(width / 2 - 190, 8, 190, 62);
    g.fillGradientStyle(INK, INK, INK, INK, 0.75, 0, 0.75, 0).fillRect(width / 2, 8, 190, 62);
    this.scoreLabel.setText(t(race === null ? 'SCORE' : 'TIME')).setX(width - 20 - right);
    this.scoreText.setText(race === null ? num(score) : raceTime(race)).setX(width - 20 - right);

    let line = '';
    let sub = '';
    const hurry = !!goal && goal.msLeft <= 10000;
    if (goal) {
      line = goal.title.toUpperCase();
      sub = clock(goal.msLeft);
    } else if (waves.state === 'active') {
      line = round;
      sub = t('{n} left', { n: waves.remaining });
    } else if (waves.state === 'intermission') {
      line = t('NEXT WAVE');
      sub = t('in {n}', { n: Math.ceil(waves.timeToNextWave(now) / 1000) });
    }
    this.waveText.setText(line).setX(width / 2);
    this.waveText.setScale(Math.min(1, 360 / Math.max(1, this.waveText.width)));
    this.waveSub.setText(sub).setX(width / 2).setColor(hurry ? '#ff7a5c' : goal ? C.gold : C.dim).setFontSize(goal ? 24 : 18).setY(goal ? 42 : 46);
    this.drawGoal(goal?.hud ?? null, now);

    const by = Math.max(Math.round(height * (isTouch() ? 0.235 : 0.27)), goal?.hud.progress ? 216 : 0); // clear of the goal's readout
    // With a portrait, picture and words are centred together.
    const pic = this.face.visible ? FACE.w + 28 : 0;
    const words = Math.max(this.banner.displayWidth, this.subBanner.displayWidth);
    const mid = width / 2 + pic / 2;
    this.banner.setPosition(mid, by);
    this.subBanner.setPosition(mid, by + 46);
    this.face.setPosition(mid - words / 2 - 28 - FACE.w / 2, by + 12);
    this.frame.setPosition(this.face.x, this.face.y);
    this.bannerBack.clear();
    const half = Math.max(480, (words + pic) / 2 + 220); // still dark behind the ends of a long line
    this.bannerBack.fillGradientStyle(INK, INK, INK, INK, 0, 0.8, 0, 0.8).fillRect(width / 2 - half, by - 46, half, 116);
    this.bannerBack.fillGradientStyle(INK, INK, INK, INK, 0.8, 0, 0.8, 0).fillRect(width / 2, by - 46, half, 116);
    for (const y of [by - 46, by + 69]) {
      this.bannerBack.fillGradientStyle(0xc79a5b, 0xc79a5b, 0xc79a5b, 0xc79a5b, 0, 0.9, 0, 0.9).fillRect(width / 2 - 360, y, 360, 1.5);
      this.bannerBack.fillGradientStyle(0xc79a5b, 0xc79a5b, 0xc79a5b, 0xc79a5b, 0.9, 0, 0.9, 0).fillRect(width / 2, y, 360, 1.5);
    }
    // Just above the slot bar; on touch screens between the thumbs.
    if (isTouch()) {
      const [from, to] = [Math.max(safe.left, 18) + 246, width - Math.max(safe.right, 18) - 350]; // stick to dodge button
      this.hint.setWordWrapWidth(Math.min(480, to - from - 28)).setPosition((from + to) / 2, height - Math.max(safe.bottom, 12) - 8);
    }
    else this.hint.setScale(Math.min(1, (width - 24) / this.hint.width)).setPosition(width / 2, height - 104);
  }

  /** Frame-rate readout under the score (F toggles it); '' hides it. */
  setFps(text: string): void {
    // On touch screens the pause button is in that corner, so below it and clear of the notch.
    this.fpsText.setText(text).setPosition(this.scene.scale.width - (isTouch() ? Math.max(stage().safe.right, 20) : 20), isTouch() ? 98 : 74);
  }

  /** Boss health bar under the wave line; pass null to hide. */
  updateBoss(boss: (Enemy & { enraged?: boolean }) | null, wanted = false): void {
    this.bossBar.clear();
    if (!boss || !boss.active) {
      this.bossName.setVisible(false);
      this.bossTrail = 1;
      return;
    }
    const { width } = this.scene.scale;
    const w = Math.min(560, width - 320);
    const x = width / 2 - w / 2;
    const pct = Phaser.Math.Clamp(boss.health.fraction, 0, 1);
    const y = wanted ? 86 : 104; // whoever is wanted is already named in the line above
    this.bossTrail = Math.max(pct, this.bossTrail - 0.004);
    bar(this.bossBar, x, y, w, 14, pct, this.bossTrail, wanted ? [0xffd05a, 0xb8741a] : boss.enraged ? [0xff9a3a, 0xd0260c] : [0xe2553c, 0x7c1a10], 20);
    this.bossBar.lineStyle(1, 0xc79a5b, 0.8).strokeRect(x - 3.5, y - 3.5, w + 7, 21);
    this.bossName
      .setVisible(!wanted)
      .setX(width / 2)
      .setColor(boss.enraged ? '#ffb27a' : C.bone)
      .setText(boss.enraged ? t('{name}  ·  ENRAGED', { name: t(boss.stats.name).toUpperCase() }) : t(boss.stats.name).toUpperCase());
  }

  /** Under the time left: how far along, and a small picture for each grub carried or egg in the nest. */
  private drawGoal(goal: GoalHud | null, now: number): void {
    const g = this.goalBar;
    g.clear();
    const cx = this.scene.scale.width / 2;
    const { progress, pips = [] } = goal ?? {};
    this.goalText.setVisible(!!progress);
    let y = 84;
    if (progress) {
      const w = 300;
      bar(g, cx - w / 2, y, w, 22, Phaser.Math.Clamp(progress.have / progress.need, 0, 1), 0, [0xffd98a, 0xa8702a], progress.need);
      g.lineStyle(1, 0xc79a5b, 0.8).strokeRect(cx - w / 2 - 3.5, y - 3.5, w + 7, 29);
      this.goalText.setText(`${progress.have} / ${progress.need}`).setPosition(cx, y - 2);
      y += 34;
    }
    const size = progress ? 34 : 46;
    pips.forEach((p, i) => {
      const img = (this.goalIcons[i] ??= this.scene.add.image(0, 0, p.icon).setScrollFactor(0).setDepth(102));
      const x = cx + (i - (pips.length - 1) / 2) * (size + 12);
      const beat = p.state === 'alarm' ? 0.5 + 0.5 * Math.sin(now / 90) : 0;
      g.fillStyle(p.state === 'alarm' ? 0x8a1c10 : INK, p.state === 'alarm' ? 0.6 + 0.4 * beat : 0.7).fillCircle(x, y + size / 2, size * 0.58);
      g.lineStyle(2, p.state === 'alarm' ? 0xff7a5c : p.state === 'on' ? 0xe0b36a : 0x5a6660, 0.9).strokeCircle(x, y + size / 2, size * 0.58);
      img.setTexture(p.icon).setVisible(true).setPosition(x, y + size / 2).setDisplaySize(size * (0.9 + beat * 0.12), size * (0.9 + beat * 0.12));
      img.setAlpha(p.state === 'off' || p.state === 'gone' ? 0.22 : 1);
      if (p.state === 'gone') g.lineStyle(4, 0xe2553c, 0.9).lineBetween(x - size * 0.3, y + size * 0.2, x + size * 0.3, y + size * 0.8);
    });
    for (let i = pips.length; i < this.goalIcons.length; i++) this.goalIcons[i].setVisible(false);
  }

  /** Big centred message that fades out, with a character's portrait if it's about one. */
  announce(title: string, subtitle = '', holdMs = 1200, who?: string): void {
    const key = `portrait-${who}`;
    const show = !!who && this.scene.textures.exists(key);
    this.face.setVisible(show);
    this.frame.setVisible(show).setSize(FACE.w, FACE.h);
    if (show) this.face.setTexture(key).setDisplaySize(FACE.w, FACE.h);
    this.banner.setText(title.toUpperCase());
    // Long titles shrink to fit instead of running off the screen.
    const room = this.scene.scale.width - 80 - (show ? FACE.w + 28 : 0);
    this.banner.setScale(Math.min(1, room / Math.max(1, this.banner.width)));
    this.subBanner.setText(subtitle);
    this.subBanner.setScale(Math.min(1, room / Math.max(1, this.subBanner.width)));
    const all = [this.banner, this.subBanner, this.bannerBack, this.face, this.frame];
    this.scene.tweens.killTweensOf(all);
    this.scene.tweens.add({ targets: all, alpha: { from: 0.2, to: 1 }, duration: 160 });
    this.scene.tweens.add({ targets: all, alpha: 0, delay: holdMs + 200, duration: 450 });
  }
}

/** A gauge with a lit top edge, a pale trail for recent loss, and tick marks. */
function bar(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, pct: number, trail: number, [top, foot]: number[], ticks: number): void {
  g.fillStyle(0x000000, 0.7).fillRect(x - 2, y - 2, w + 4, h + 4);
  g.fillStyle(0xf3dcb0, 0.75).fillRect(x, y, w * trail, h);
  g.fillGradientStyle(top, top, foot, foot, 1).fillRect(x, y, w * pct, h);
  g.fillStyle(0xffffff, 0.28).fillRect(x, y, w * pct, 2);
  g.fillStyle(0x000000, 0.35);
  for (let i = 1; i < ticks; i++) g.fillRect(x + (w * i) / ticks, y, 1, h);
}
