import type Phaser from 'phaser';
import { ENEMIES } from '../config/balance';
import { CHAPTERS } from '../config/chapters';
import { t } from '../i18n';
import { isTouch } from '../view/stage';
import type { PortalView } from '../view/types';
import { OffscreenArrows } from './OffscreenArrows';
import { C, body, heading, panel } from './theme';

interface Gate extends PortalView {
  chapter: number;
  sign: Phaser.GameObjects.Container;
}

type Project = (x: number, y: number) => { x: number; y: number };

/** The ways on to the next maps, each in its map's colour, with a sign that says where it leads and who waits there. */
export class Portals {
  private gates: Gate[] = [];
  private arrows: OffscreenArrows;

  constructor(private scene: Phaser.Scene) {
    this.arrows = new OffscreenArrows(scene, 2, 'arrow-portal');
  }

  get isOpen(): boolean {
    return this.gates.length > 0;
  }

  open(chapter: number, x: number, y: number, isNew: boolean): void {
    const { scene } = this;
    const color = CHAPTERS[chapter].portalColor;
    const glow = scene.add.circle(x, y, 60, color, 0.28).setDepth(4);
    scene.tweens.add({ targets: glow, scale: 1.25, alpha: 0.1, yoyo: true, repeat: -1, duration: 900 });
    const swirl = scene.add.image(x, y, 'portal').setDepth(5).setScale(0).setTint(color);
    scene.tweens.add({ targets: swirl, scale: 1, duration: 600, ease: 'Back.Out' });
    scene.tweens.add({ targets: swirl, angle: 360, repeat: -1, duration: 2400 });
    this.gates.push({ chapter, x, y, color, sign: this.sign(chapter, isNew) });
  }

  /** Part of the HUD, so it reads the same over the 2D and the 3D view. */
  private sign(chapter: number, isNew: boolean): Phaser.GameObjects.Container {
    const { scene } = this;
    const { name, boss, portalColor } = CHAPTERS[chapter];
    const face = `portrait-${boss}`;
    const hasFace = scene.textures.exists(face);
    const left = hasFace ? 66 : 14;
    const title = heading(scene, left, 6, t(name).toUpperCase(), 25, C.bone, { letterSpacing: 1 });
    const who = body(scene, left, 35, t('Boss: {name}', { name: t(ENEMIES[boss].name) }), 16, C.dim);
    const w = Math.max(title.width, who.width) + left + 14;
    const g = scene.add.graphics();
    panel(g, 0, 0, w, 62, { alpha: 0.82, edge: portalColor, edgeAlpha: 0.7, corner: 10 });
    const parts: Phaser.GameObjects.GameObject[] = [g, title, who];
    if (hasFace) {
      const img = scene.add.image(8, 6, face).setOrigin(0, 0);
      const side = Math.min(img.width, img.height);
      img.setCrop((img.width - side) / 2, 0, side, side).setScale(50 / side);
      img.x -= ((img.width - side) / 2) * img.scaleX;
      parts.push(img);
    }
    if (isNew) {
      const tag = heading(scene, w - 6, -21, t('NEW!'), 19, C.ink, { padding: { x: 7, y: 2 }, backgroundColor: C.gold }).setOrigin(1, 0).setShadow(0, 0, '', 0);
      parts.push(tag);
      scene.tweens.add({ targets: tag, scale: 1.12, yoyo: true, repeat: -1, duration: 520, ease: 'Sine.InOut' });
    }
    const box = scene.add.container(0, 0, parts).setScrollFactor(0).setDepth(94).setSize(w, 62).setAlpha(0);
    scene.tweens.add({ targets: box, alpha: 1, duration: 400, delay: 250 });
    return box;
  }

  /** Keeps signs and arrows where they belong; returns the map of the portal within `reach` of the kiwi, if any. */
  update(kiwi: { x: number; y: number }, reach: number, now: number, project?: Project): number | null {
    this.arrows.update(this.gates, now, project);
    const cam = this.scene.cameras.main;
    const toScreen = project ?? ((x: number, y: number) => ({ x: (x - cam.worldView.x) * cam.zoom, y: (y - cam.worldView.y) * cam.zoom }));
    const { width, height } = this.scene.scale;
    // Side by side below the portals; on touch screens above, as the thumbs' controls are below.
    const above = isTouch();
    const spots = this.gates.map((g) => ({ g, at: toScreen(g.x, g.y) })).sort((a, b) => a.at.x - b.at.x);
    let from = 8;
    for (const { g, at } of spots) {
      const on = at.x > 0 && at.x < width && at.y > 0 && at.y < height;
      g.sign.setVisible(on);
      if (!on) continue;
      const x = Math.min(width - g.sign.width - 8, Math.max(from, at.x - g.sign.width / 2));
      const y = above ? Math.max(104, at.y - (project ? 135 : 52 * cam.zoom) - 62) : Math.min(height - 70, at.y + (project ? 26 : 62 * cam.zoom));
      g.sign.setPosition(Math.round(x), Math.round(y));
      from = x + g.sign.width + 10;
    }
    return this.gates.find((g) => Math.hypot(g.x - kiwi.x, g.y - kiwi.y) <= reach)?.chapter ?? null;
  }

  views(): PortalView[] {
    return this.gates.map(({ x, y, color }) => ({ x, y, color }));
  }
}
