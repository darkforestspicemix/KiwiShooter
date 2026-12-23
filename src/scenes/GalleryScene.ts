import Phaser from 'phaser';
import { ENEMIES, KIWI, type EnemyKind } from '../config/balance';
import { GALLERY, type GalleryEntry } from '../config/gallery';
import { sfx } from '../audio/sfx';
import { firstAppearance, loadMet } from '../systems/bestiary';
import { backdrop, body, button, C, FONT, heading, panel, rule } from '../ui/theme';
import { modelSet, RENEWED, setModelSet, type ModelSet } from '../view/modelSet';
import type { ModelViewer, Rect } from '../view3d/ModelViewer';

/** Characters with a new model on trial: which one to show (and to play with), or both at once. */
const VERSIONS = ['old', 'new', 'both'] as const;
const VERSION_LABEL = { old: 'MODEL: OLD', new: 'MODEL: NEW', both: 'MODEL: BOTH' } as const;

const ROLE_COLOR: Record<GalleryEntry['role'], string> = { Hero: C.moss, Predator: C.bone, Boss: C.ember };

/** Characters you've met: a 3D model you can turn, its map sprite, stats and tips. Unmet ones are silhouettes. */
export class GalleryScene extends Phaser.Scene {
  private viewer: ModelViewer | null = null;
  private index = 0;
  private met = new Set<string>();
  private rows: { name: Phaser.GameObjects.Text; mark: Phaser.GameObjects.Rectangle }[] = [];
  private sprite!: Phaser.GameObjects.Image;
  private title!: Phaser.GameObjects.Text;
  private role!: Phaser.GameObjects.Text;
  private about!: Phaser.GameObjects.Text;
  private gauges!: Phaser.GameObjects.Graphics;
  private portrait!: Phaser.GameObjects.Image;
  private portraitEdge!: Phaser.GameObjects.Rectangle;
  private gaugeTexts: { label: Phaser.GameObjects.Text; value: Phaser.GameObjects.Text }[] = [];
  private col = { x: 0, w: 0, y: 0 };
  private walkToggle!: { setLabel(t: string): void };
  private version: ModelSet | 'both' = 'old';
  private versionToggle!: Phaser.GameObjects.Text;

  constructor() {
    super('Gallery');
  }

  create(): void {
    const { width, height } = this.scale;
    this.met = loadMet();
    this.index = 0;
    this.version = modelSet();
    this.rows = [];
    this.gaugeTexts = [];
    this.input.setDefaultCursor('default');
    backdrop(this, 0.84);

    const m = Math.round(Math.min(48, width * 0.03));
    heading(this, m, 24, 'CHARACTERS', 50, C.bone, { letterSpacing: 2 });
    heading(this, m + 2, 80, `MET ${GALLERY.filter((g) => this.met.has(g.id)).length} OF ${GALLERY.length}`, 20, C.gold, { letterSpacing: 2 });
    rule(this, m, 108, 220);

    // List on the left.
    const top = 126;
    const listW = 220;
    const rowH = Math.min(46, (height - top - 90) / GALLERY.length);
    GALLERY.forEach((g, i) => {
      const y = top + i * rowH;
      const known = this.met.has(g.id);
      const mark = this.add.rectangle(m, y, listW, rowH - 5, 0xe0b36a, 0.16).setOrigin(0, 0).setStrokeStyle(1, 0xe0b36a, 0.8);
      const name = heading(this, m + 14, y + rowH / 2 - 2, known ? g.name.toUpperCase() : '? ? ?', Math.round(rowH * 0.55), known ? ROLE_COLOR[g.role] : '#5f6d66').setOrigin(0, 0.5);
      this.add.zone(m, y, listW, rowH - 5).setOrigin(0, 0).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.select(i));
      this.rows.push({ name, mark });
    });

    // The stage in the middle, the text on the right.
    const textW = Math.round(Phaser.Math.Clamp(width * 0.27, 270, 420));
    const x0 = m + listW + 28;
    const rect: Rect = { x: x0, y: 40, width: width - x0 - textW - m - 32, height: height - 40 - 86 };
    const g = this.add.graphics();
    panel(g, rect.x - 1, rect.y - 1, rect.width + 2, rect.height + 2, { alpha: 0.5 });
    body(this, rect.x, rect.y + rect.height + 12, 'Drag to turn  ·  wheel to zoom', 17, C.dim);
    this.versionToggle = heading(this, rect.x + rect.width, rect.y + rect.height + 10, '', 22, C.gold, { letterSpacing: 1 })
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.nextVersion());

    const x = rect.x + rect.width + 32;
    this.col = { x, w: textW, y: 0 };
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

    const by = height - 62;
    button(this, m, by, listW, 42, 'BACK', 'ESC', () => this.scene.start('Menu'));
    this.walkToggle = button(this, x, by, textW, 42, 'STAND STILL', 'W', () => this.toggleWalk());

    // The 3D stage: its own canvas over the panel, downloaded on first use. Without WebGL, the rendered portrait stays.
    let closed = false;
    const loading = heading(this, rect.x + rect.width / 2, rect.y + rect.height / 2, 'LOADING…', 24, C.dim).setOrigin(0.5);
    const stage: Rect = { ...rect, y: rect.y };
    void import('../view3d/ModelViewer')
      .then(async (mod) => {
        await mod.loadAssets();
        if (closed) return;
        this.viewer = new mod.ModelViewer(document.getElementById('game') ?? document.body, stage, { x: 14, y: 14, size: 84 });
        loading.destroy();
        this.select(this.index, true);
      })
      .catch(() => loading.setText('3D PREVIEW UNAVAILABLE'));
    const relayout = () => this.scene.restart();
    this.scale.on('resize', relayout);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      closed = true;
      this.scale.off('resize', relayout);
      this.viewer?.dispose();
      this.viewer = null;
    });

    const kb = this.input.keyboard!;
    kb.on('keydown-UP', () => this.select((this.index + GALLERY.length - 1) % GALLERY.length));
    kb.on('keydown-DOWN', () => this.select((this.index + 1) % GALLERY.length));
    kb.on('keydown-N', () => this.nextVersion());
    kb.on('keydown-W', () => this.toggleWalk());
    kb.on('keydown-ESC', () => this.scene.start('Menu'));
    this.select(0, true);
  }

  private toggleWalk(): void {
    if (!this.viewer) return;
    this.viewer.walking = !this.viewer.walking;
    this.walkToggle.setLabel(this.viewer.walking ? 'STAND STILL' : 'WALK');
  }

  /** Old model, new model, both. Old and new also set what the game uses. */
  private nextVersion(): void {
    if (!this.versionToggle.visible) return;
    this.version = VERSIONS[(VERSIONS.indexOf(this.version) + 1) % VERSIONS.length];
    if (this.version !== 'both') setModelSet(this.version);
    this.select(this.index);
  }

  private select(i: number, quiet = false): void {
    this.index = i;
    const g = GALLERY[i];
    const known = this.met.has(g.id);
    this.rows.forEach((r, j) => {
      r.mark.setVisible(j === i);
      r.name.setAlpha(j === i ? 1 : 0.8);
    });
    this.sprite.setTexture(g.sprite);
    this.sprite.setScale(Math.min(60 / this.sprite.width, 60 / this.sprite.height, 1.6));
    if (known) this.sprite.clearTint();
    else this.sprite.setTintFill(0x050805);
    const choice = known && RENEWED.includes(g.id);
    this.versionToggle.setVisible(choice).setText(`${VERSION_LABEL[this.version]}   N`);
    this.viewer?.show(g.id, !known, choice ? this.version : modelSet());
    if (!quiet) sfx.play('click');

    const { x, w } = this.col;
    this.gauges.clear();
    const gauge = (n: number, label: string, value: string, f: number, y: number) => {
      this.gaugeTexts[n].label.setText(label).setY(y);
      this.gaugeTexts[n].value.setText(value).setY(y - 2);
      this.gauges.fillStyle(0x000000, 0.6).fillRect(x, y + 22, w, 6);
      this.gauges.fillStyle(0xe0b36a, 1).fillRect(x, y + 22, w * Phaser.Math.Clamp(f, 0.02, 1), 6);
    };
    this.gaugeTexts.forEach((t) => (t.label.setText(''), t.value.setText('')));
    this.portrait.setVisible(false);
    this.portraitEdge.setVisible(false);
    if (!known) {
      this.role.setText('NOT MET YET').setColor(C.dim);
      this.title.setText('? ? ?');
      this.about.setY(this.title.y + this.title.height + 14).setText('Keep playing to meet this one. It will show up here once it has crossed your path.');
      return;
    }
    const enemy = g.id === 'kiwi' ? null : ENEMIES[g.id as EnemyKind];
    const first = enemy ? firstAppearance(g.id as EnemyKind) : null;
    this.role.setText((first ? `${g.role}  ·  FROM WAVE ${first.wave}, ${first.chapter}` : g.role).toUpperCase()).setColor(ROLE_COLOR[g.role]);
    this.title.setText(g.name.toUpperCase());
    let y = this.title.y + this.title.height + 8;
    // Boss health is on another scale altogether, so the gauge is logarithmic; the number is exact.
    const hp = enemy?.maxHealth ?? KIWI.maxHealth;
    gauge(0, 'HEALTH', `${hp}`, Math.log(hp / 8) / Math.log(300), y);
    gauge(1, 'SPEED', `${enemy?.speed ?? KIWI.speed}`, (enemy?.speed ?? KIWI.speed) / 260, (y += 40));
    if (enemy) gauge(2, 'TOUCH DAMAGE', `${enemy.contactDamage}`, enemy.contactDamage / 30, (y += 40));
    this.about.setY(y + 46).setText([g.description, '', g.attacks, '', `Tip: ${g.tip}`].join('\n'));
    // Small windows: shrink the text rather than run under the button.
    this.about.setFontSize(20);
    for (let s = 19; s >= 14 && this.about.y + this.about.height > this.scale.height - 72; s--) this.about.setFontSize(s);
    this.placePortrait(`portrait-${g.id}`);
  }

  /** The rendered portrait, cropped to whatever space is left under the text. */
  private placePortrait(key: string): void {
    const top = this.about.y + this.about.height + 18;
    const room = this.scale.height - 62 - 18 - top;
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
