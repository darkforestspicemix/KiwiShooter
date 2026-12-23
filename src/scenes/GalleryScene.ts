import Phaser from 'phaser';
import { ENEMIES, KIWI, type EnemyKind } from '../config/balance';
import { GALLERY, type GalleryEntry } from '../config/gallery';
import { sfx } from '../audio/sfx';
import { firstAppearance, loadMet } from '../systems/bestiary';
import { backdrop, body, button, C, FONT, heading, panel, rule, sides } from '../ui/theme';
import { isTouch, stage as onScreen } from '../view/stage';
import { relayout } from './overlay';
import type { ModelViewer, Rect } from '../view3d/ModelViewer';
import { t } from '../i18n';

const ROLE_COLOR: Record<GalleryEntry['role'], string> = { Hero: C.moss, Predator: C.bone, Boss: C.ember };

/** Characters you've met: a 3D model you can turn, its map sprite, stats and tips. Unmet ones are silhouettes. */
export class GalleryScene extends Phaser.Scene {
  private viewer: ModelViewer | null = null;
  private index = 0;
  private met = new Set<string>();
  private rows: { name: Phaser.GameObjects.Text; mark: Phaser.GameObjects.Rectangle; zone: Phaser.GameObjects.Zone }[] = [];
  private sprite!: Phaser.GameObjects.Image;
  private title!: Phaser.GameObjects.Text;
  private textW = 0;
  /** The row at the top of the list. */
  private first = 0;
  private scroll: (first: number) => void = () => {};
  private reveal: (i: number) => void = () => {};
  private role!: Phaser.GameObjects.Text;
  private about!: Phaser.GameObjects.Text;
  private gauges!: Phaser.GameObjects.Graphics;
  private portrait!: Phaser.GameObjects.Image;
  private portraitEdge!: Phaser.GameObjects.Rectangle;
  private gaugeTexts: { label: Phaser.GameObjects.Text; value: Phaser.GameObjects.Text }[] = [];
  /** Height of the buttons along the foot. */
  private foot = 42;
  private col = { x: 0, w: 0, y: 0 };
  private walkToggle!: { setLabel(t: string): void };

  constructor() {
    super('Gallery');
  }

  create(): void {
    const { width, height } = this.scale;
    this.met = loadMet();
    this.index = 0;
    this.rows = [];
    this.gaugeTexts = [];
    this.input.setDefaultCursor('default');
    backdrop(this, 0.84);

    const touch = isTouch();
    const edge = sides(Math.round(Math.min(48, width * 0.03)));
    const m = Math.round(edge.left);
    heading(this, m, 24, t('CHARACTERS'), 50, C.bone, { letterSpacing: 2 });
    heading(this, m + 2, 80, t('MET {met} OF {all}', { met: GALLERY.filter((g) => this.met.has(g.id)).length, all: GALLERY.length }), 20, C.gold, { letterSpacing: 2 });
    rule(this, m, 108, 220);

    // List on the left; on touch screens in two columns, so each name is big enough for a finger.
    const top = 126;
    const listW = touch ? 330 : 220;
    const cols = touch ? 2 : 1;
    const colW = listW / cols;
    const footH = touch ? 66 : 42;
    // As many rows as fit at a size worth reading; the rest is a scroll away.
    const room = height - top - footH - 48;
    const all = Math.ceil(GALLERY.length / cols);
    const show = Math.min(all, Math.floor(room / (touch ? 58 : 31)));
    const rowH = Math.min(46 * (touch ? 1.6 : 1), room / show);
    GALLERY.forEach((g, i) => {
      const x = m + (i % cols) * colW;
      const y = 0;
      const known = this.met.has(g.id);
      const mark = this.add.rectangle(x, y, colW - (touch ? 6 : 0), rowH - 5, 0xe0b36a, 0.16).setOrigin(0, 0).setStrokeStyle(1, 0xe0b36a, 0.8);
      const name = heading(this, x + 14, y + rowH / 2 - 2, known ? t(g.name).toUpperCase() : '? ? ?', Math.round(Math.min(25, rowH * 0.55)), known ? ROLE_COLOR[g.role] : '#5f6d66').setOrigin(0, 0.5);
      name.setScale(Math.min(1, (colW - 34) / name.width));
      const zone = this.add.zone(x, y, colW, rowH - 5).setOrigin(0, 0).setInteractive({ useHandCursor: true });
      // On a touch screen a finger may be starting to scroll: only a tap that stayed put picks a name.
      zone.on(touch ? 'pointerup' : 'pointerdown', (p: Phaser.Input.Pointer) => (!touch || Math.abs(p.y - p.downY) < 14) && this.select(i));
      this.rows.push({ name, mark, zone });
    });
    const bar = this.add.rectangle(m + listW + 4, top, 3, room, 0xe0b36a, 0.18).setOrigin(0, 0).setVisible(show < all);
    const thumb = this.add.rectangle(bar.x, top, 3, (room * show) / all, 0xe0b36a, 0.8).setOrigin(0, 0).setVisible(show < all);
    this.first = 0;
    this.scroll = (first) => {
      this.first = Phaser.Math.Clamp(Math.round(first), 0, all - show);
      this.rows.forEach(({ name, mark, zone }, i) => {
        const row = Math.floor(i / cols) - this.first;
        const on = row >= 0 && row < show;
        const y = top + row * rowH;
        mark.setY(y).setVisible(on && i === this.index);
        name.setY(y + rowH / 2 - 2).setVisible(on);
        zone.setY(y);
        if (zone.input) zone.input.enabled = on;
      });
      thumb.setY(top + (room * this.first) / all);
    };
    this.reveal = (i) => {
      const row = Math.floor(i / cols);
      this.scroll(row < this.first ? row : row >= this.first + show ? row - show + 1 : this.first);
    };
    const overList = (p: Phaser.Input.Pointer) => p.x < m + listW + 14;
    this.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => overList(p) && this.scroll(this.first + Math.sign(dy) * 2));
    let from = 0;
    this.input.on('pointerdown', () => (from = this.first));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => touch && p.isDown && p.downX < m + listW + 14 && this.scroll(from + (p.downY - p.y) / rowH));

    // The stage in the middle, the text on the right.
    const textW = Math.round(Phaser.Math.Clamp(width * 0.27, 270, 420));
    const x0 = m + listW + 28;
    const rect: Rect = { x: x0, y: 40, width: width - x0 - textW - edge.right - 32, height: height - 40 - footH - 44 };
    const g = this.add.graphics();
    panel(g, rect.x - 1, rect.y - 1, rect.width + 2, rect.height + 2, { alpha: 0.5 });
    body(this, rect.x + rect.width / 2, rect.y + rect.height + 12, touch ? t('Drag to turn  ·  pinch to zoom') : t('Drag to turn  ·  wheel to zoom'), 17, C.dim).setOrigin(0.5, 0);

    const x = rect.x + rect.width + 32;
    this.col = { x, w: textW, y: 0 };
    this.textW = textW;
    this.role = heading(this, x, 40, '', 20, C.gold, { letterSpacing: 2 });
    this.title = this.add.text(x, 62, '', { fontFamily: FONT.head, fontSize: '58px', color: C.bone, wordWrap: { width: textW }, lineSpacing: -10 }).setShadow(0, 2, 'rgba(0,0,0,0.7)', 6, true, true);
    this.gauges = this.add.graphics();
    for (let i = 0; i < 3; i++) this.gaugeTexts.push({ label: heading(this, x, 0, '', 17, C.dim, { letterSpacing: 1 }), value: heading(this, x + textW, 0, '', 20, C.bone).setOrigin(1, 0) });
    this.about = body(this, x, 0, '', 20, C.bone, { wordWrap: { width: textW }, lineSpacing: 3 });
    this.portrait = this.add.image(x, 0, '__DEFAULT').setOrigin(0, 0).setVisible(false);
    this.portraitEdge = this.add.rectangle(x, 0, 10, 10).setOrigin(0, 0).setStrokeStyle(1, 0xc79a5b, 0.6).setVisible(false);
    // The 2D view's sprite, small, in the corner of the stage.
    panel(g, rect.x + 14, rect.y + 14, 84, 84, { alpha: 0.6, corner: 0 });
    body(this, rect.x + 20, rect.y + 16, '2D', 14, C.dim).setDepth(3);
    this.sprite = this.add.image(rect.x + 56, rect.y + 58, 'kiwi');

    const by = height - footH - 20;
    button(this, m, by, listW, footH, t('BACK'), 'ESC', () => this.scene.start('Menu'));
    this.foot = footH;
    this.walkToggle = button(this, x, by, textW, footH, t('STAND STILL'), 'W', () => this.toggleWalk());

    // The 3D stage: its own canvas over the panel, downloaded on first use. Without WebGL, the rendered portrait stays.
    let closed = false;
    const loading = heading(this, rect.x + rect.width / 2, rect.y + rect.height / 2, t('LOADING…'), 24, C.dim).setOrigin(0.5);
    const stage: Rect = { ...rect, y: rect.y };
    void import('../view3d/ModelViewer')
      .then(async (mod) => {
        await mod.loadAssets(undefined, ['kiwi']);
        if (closed) return;
        // The viewer has a canvas of its own, placed in CSS pixels.
        const k = 1 / onScreen().scale;
        const css = { x: stage.x * k, y: stage.y * k, width: stage.width * k, height: stage.height * k };
        this.viewer = new mod.ModelViewer(document.getElementById('game') ?? document.body, css, { x: 14 * k, y: 14 * k, size: 84 * k });
        loading.destroy();
        this.select(this.index, true);
      })
      .catch(() => loading.setText('3D PREVIEW UNAVAILABLE'));
    relayout(this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      closed = true;
      this.viewer?.dispose();
      this.viewer = null;
    });

    const kb = this.input.keyboard!;
    kb.on('keydown-UP', () => this.select((this.index + GALLERY.length - 1) % GALLERY.length));
    kb.on('keydown-DOWN', () => this.select((this.index + 1) % GALLERY.length));
    kb.on('keydown-W', () => this.toggleWalk());
    kb.on('keydown-ESC', () => this.scene.start('Menu'));
    this.select(0, true);
  }

  private toggleWalk(): void {
    if (!this.viewer) return;
    this.viewer.walking = !this.viewer.walking;
    this.walkToggle.setLabel(t(this.viewer.walking ? 'STAND STILL' : 'WALK'));
  }

  private select(i: number, quiet = false): void {
    this.index = i;
    const g = GALLERY[i];
    const known = this.met.has(g.id);
    this.rows.forEach((r, j) => r.name.setAlpha(j === i ? 1 : 0.8));
    this.reveal(i);
    this.sprite.setTexture(g.sprite);
    this.sprite.setScale(Math.min(60 / this.sprite.width, 60 / this.sprite.height, 1.6));
    if (known) this.sprite.clearTint();
    else this.sprite.setTintFill(0x050805);
    void this.viewer?.show(g.id, !known);
    if (!quiet) sfx.play('click');

    const { x, w } = this.col;
    this.gauges.clear();
    const gauge = (n: number, label: string, value: string, f: number, y: number) => {
      this.gaugeTexts[n].label.setText(label).setY(y);
      this.gaugeTexts[n].value.setText(value).setY(y - 2);
      this.gauges.fillStyle(0x000000, 0.6).fillRect(x, y + 22, w, 6);
      this.gauges.fillStyle(0xe0b36a, 1).fillRect(x, y + 22, w * Phaser.Math.Clamp(f, 0.02, 1), 6);
    };
    this.gaugeTexts.forEach((g) => (g.label.setText(''), g.value.setText('')));
    this.portrait.setVisible(false);
    this.portraitEdge.setVisible(false);
    if (!known) {
      this.role.setText(t('NOT MET YET')).setColor(C.dim);
      this.title.setText('? ? ?');
      this.about.setY(this.title.y + this.title.height + 14).setText(t('Keep playing to meet this one. It will show up here once it has crossed your path.'));
      return;
    }
    const enemy = g.id === 'kiwi' ? null : ENEMIES[g.id as EnemyKind];
    const first = enemy ? firstAppearance(g.id as EnemyKind) : null;
    this.role.setText((first ? t('{role}  ·  FROM WAVE {wave}, {map}', { role: t(g.role), wave: first.wave, map: t(first.chapter) }) : t(g.role)).toUpperCase()).setColor(ROLE_COLOR[g.role]).setScale(1);
    this.role.setScale(Math.min(1, this.textW / this.role.width));
    this.title.setText(t(g.name).toUpperCase());
    let y = this.title.y + this.title.height + 8;
    // Boss health is on another scale altogether, so the gauge is logarithmic; the number is exact.
    const hp = enemy?.maxHealth ?? KIWI.maxHealth;
    gauge(0, t('HEALTH'), `${hp}`, Math.log(hp / 8) / Math.log(300), y);
    gauge(1, t('SPEED'), `${enemy?.speed ?? KIWI.speed}`, (enemy?.speed ?? KIWI.speed) / 260, (y += 40));
    if (enemy) gauge(2, t('TOUCH DAMAGE'), `${enemy.contactDamage}`, enemy.contactDamage / 30, (y += 40));
    this.about.setY(y + 46).setText([t(g.description), '', t(g.attacks), '', t('Tip: {tip}', { tip: t(g.tip) })].join('\n'));
    // Small windows: shrink the text rather than run under the button.
    this.about.setFontSize(20);
    for (let s = 19; s >= 14 && this.about.y + this.about.height > this.scale.height - this.foot - 30; s--) this.about.setFontSize(s);
    this.placePortrait(`portrait-${g.id}`);
  }

  /** The rendered portrait, cropped to whatever space is left under the text. */
  private placePortrait(key: string): void {
    const top = this.about.y + this.about.height + 18;
    const room = this.scale.height - this.foot - 38 - top;
    if (room < 110 || !this.textures.exists(key)) return;
    const { x, w } = this.col;
    const p = this.portrait.setTexture(key);
    const k = w / p.width;
    const h = Math.min(room, p.height * k);
    const cut = (p.height - h / k) * 0.45; // keep a little more of the top, where the face is
    p.setScale(k).setCrop(0, cut, p.width, h / k).setPosition(x, top - cut * k).setVisible(true);
    this.portraitEdge.setPosition(x, top).setSize(w, h).setVisible(true);
  }
}
