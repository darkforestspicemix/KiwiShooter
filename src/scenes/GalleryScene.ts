import Phaser from 'phaser';
import { ENEMIES, KIWI, type EnemyKind } from '../config/balance';
import { GALLERY, type GalleryEntry } from '../config/gallery';
import { sfx } from '../audio/sfx';
import { firstAppearance, loadMet } from '../systems/bestiary';
import type { ModelViewer, Rect } from '../view3d/ModelViewer';

const FONT = 'sans-serif';
const ROLE_COLOR: Record<GalleryEntry['role'], string> = { Hero: '#6fd0ff', Predator: '#cfe8b8', Boss: '#ff9f80' };

/** Characters you've met: 2D sprite and a 3D model you can turn, with stats and tips. Unmet ones are silhouettes. */
export class GalleryScene extends Phaser.Scene {
  private viewer: ModelViewer | null = null;
  private index = 0;
  private met = new Set<string>();
  private listTexts: Phaser.GameObjects.Text[] = [];
  private sprite!: Phaser.GameObjects.Image;
  private title!: Phaser.GameObjects.Text;
  private role!: Phaser.GameObjects.Text;
  private body!: Phaser.GameObjects.Text;
  private walkToggle!: Phaser.GameObjects.Text;

  constructor() {
    super('Gallery');
  }

  create(): void {
    const { width, height } = this.scale;
    this.met = loadMet();
    this.index = 0;
    this.input.setDefaultCursor('default');
    this.add.tileSprite(0, 0, width, height, 'ground').setOrigin(0, 0);
    this.add.rectangle(0, 0, width, height, 0x06120a, 0.75).setOrigin(0, 0);

    this.add.text(32, 24, 'Character Gallery', { fontFamily: FONT, fontSize: '34px', color: '#ffffff', stroke: '#0b1a08', strokeThickness: 6 });
    this.add.text(34, 68, `Met ${GALLERY.filter((g) => this.met.has(g.id)).length} of ${GALLERY.length}`, { fontFamily: FONT, fontSize: '16px', color: '#ffe27a' });

    // List.
    GALLERY.forEach((g, i) => {
      const known = this.met.has(g.id);
      const t = this.add
        .text(40, 110 + i * 34, known ? g.name : '???', { fontFamily: FONT, fontSize: '19px', color: known ? ROLE_COLOR[g.role] : '#6b7a66' })
        .setInteractive({ useHandCursor: true });
      t.on('pointerdown', () => this.select(i));
      this.listTexts.push(t);
    });

    // Panels: 2D sprite, 3D model, text.
    const right = 260;
    const panelW = Math.max(360, width - right - 40);
    const modelRect: Rect = { x: right + 220, y: 100, width: Math.min(460, panelW - 240), height: Math.min(330, height - 330) };
    this.add.rectangle(right, 100, 200, modelRect.height, 0x0b1a08, 0.7).setOrigin(0, 0).setStrokeStyle(2, 0x6fd04a, 0.35);
    this.add.text(right + 100, 112, '2D', { fontFamily: FONT, fontSize: '14px', color: '#9fb894' }).setOrigin(0.5, 0);
    this.sprite = this.add.image(right + 100, 100 + modelRect.height / 2, 'kiwi');
    this.add.rectangle(modelRect.x, modelRect.y, modelRect.width, modelRect.height, 0x0b1a08, 0.7).setOrigin(0, 0).setStrokeStyle(2, 0x6fd04a, 0.35);
    this.add.text(modelRect.x + modelRect.width / 2, modelRect.y + modelRect.height + 8, 'drag to turn · wheel to zoom', { fontFamily: FONT, fontSize: '13px', color: '#9fb894' }).setOrigin(0.5, 0);
    this.walkToggle = this.add
      .text(modelRect.x + modelRect.width, modelRect.y + modelRect.height + 8, '', { fontFamily: FONT, fontSize: '13px', color: '#ffe27a' })
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true });
    this.walkToggle.on('pointerdown', () => {
      if (!this.viewer) return;
      this.viewer.walking = !this.viewer.walking;
      this.refreshWalk();
    });

    const textY = 100 + modelRect.height + 40;
    this.title = this.add.text(right, textY, '', { fontFamily: FONT, fontSize: '28px', color: '#ffffff', stroke: '#0b1a08', strokeThickness: 5 });
    this.role = this.add.text(right, textY + 38, '', { fontFamily: FONT, fontSize: '15px', color: '#ffe27a' });
    this.body = this.add.text(right, textY + 64, '', { fontFamily: FONT, fontSize: '16px', color: '#e4f5d6', wordWrap: { width: panelW }, lineSpacing: 5 });

    this.add.text(width - 24, height - 20, 'Esc · back to menu   ↑ ↓ · browse', { fontFamily: FONT, fontSize: '14px', color: '#cfe8b8' }).setOrigin(1, 1);

    // The 3D stage: its own canvas over the model panel, downloaded on first use. Without WebGL, 2D only.
    let closed = false;
    const loadingText = this.add.text(modelRect.x + modelRect.width / 2, modelRect.y + modelRect.height / 2, 'Loading 3D…', { fontFamily: FONT, fontSize: '16px', color: '#9fb894' }).setOrigin(0.5);
    void import('../view3d/ModelViewer')
      .then((m) => {
        if (closed) return;
        this.viewer = new m.ModelViewer(document.getElementById('game') ?? document.body, modelRect);
        loadingText.destroy();
        this.select(this.index);
      })
      .catch(() => loadingText.setText('3D preview unavailable'));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      closed = true;
      this.viewer?.dispose();
      this.viewer = null;
      this.listTexts = [];
    });

    const kb = this.input.keyboard!;
    kb.on('keydown-UP', () => this.select((this.index + GALLERY.length - 1) % GALLERY.length));
    kb.on('keydown-DOWN', () => this.select((this.index + 1) % GALLERY.length));
    kb.on('keydown-ESC', () => this.scene.start('Menu'));
    this.select(0);
  }

  private select(i: number): void {
    this.index = i;
    const g = GALLERY[i];
    const known = this.met.has(g.id);
    this.listTexts.forEach((t, j) => t.setFontStyle(j === i ? 'bold' : '').setAlpha(j === i ? 1 : 0.75));
    this.sprite.setTexture(g.sprite).setScale(g.role === 'Boss' ? 2 : 3);
    if (known) this.sprite.clearTint();
    else this.sprite.setTintFill(0x050805);
    this.viewer?.show(g.id, !known);
    this.refreshWalk();
    if (!known) {
      this.title.setText('???');
      this.role.setText('Not met yet');
      this.body.setText('Keep playing to meet this one. It will show up here once it has crossed your path.');
      return;
    }
    this.title.setText(g.name);
    const first = g.id === 'kiwi' ? null : firstAppearance(g.id as EnemyKind);
    this.role.setText(first ? `${g.role} · first appears on wave ${first.wave}, ${first.chapter}` : g.role);
    const s = g.id === 'kiwi' ? null : ENEMIES[g.id as EnemyKind];
    const stats = s
      ? `Health ${s.maxHealth} (more on later waves) · Speed ${s.speed} · Touch damage ${s.contactDamage} · ${s.score} points`
      : `Health ${KIWI.maxHealth} · Speed ${KIWI.speed}`;
    this.body.setText([g.description, '', `Attacks: ${g.attacks}`, `Tip: ${g.tip}`, '', stats].join('\n'));
    sfx.play('click');
  }

  private refreshWalk(): void {
    this.walkToggle.setText(this.viewer ? (this.viewer.walking ? 'Walking · click to stand' : 'Standing · click to walk') : '');
  }
}
