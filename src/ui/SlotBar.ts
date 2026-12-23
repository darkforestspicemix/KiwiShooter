import Phaser from 'phaser';
import { body, C, heading, INK } from './theme';
import { t } from '../i18n';

export interface Slot {
  /** The key that uses it. */
  key: string;
  label: string | (() => string);
  /** Texture of its picture; read every frame, since the main weapon changes. */
  icon(): string;
  /** Hidden slots take no space (e.g. the temporary crate-weapon slot). */
  visible?(): boolean;
  /** Fixed gauge colour instead of the ready/cooldown colours (e.g. a draining timer). */
  color?: number;
  /** 0 → 1; 1 means ready. */
  progress(now: number): number;
  isActive?(): boolean;
  /** Colour when ready; ready slots with this set also pulse. */
  readyColor?: number;
  /** Extra space before this slot, to group weapons apart from abilities. */
  gapBefore?: number;
}

const SIZE = 72;
const GAP = 8;

/** Bottom-centre bar: weapons and abilities as pictures, shaded while they recharge. */
export class SlotBar {
  private back: Phaser.GameObjects.Graphics;
  private front: Phaser.GameObjects.Graphics;
  private parts: { icon: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text; key: Phaser.GameObjects.Text }[];

  constructor(
    private scene: Phaser.Scene,
    private slots: Slot[],
  ) {
    const fix = <T extends Phaser.GameObjects.Graphics | Phaser.GameObjects.Text | Phaser.GameObjects.Image>(o: T, d: number) => o.setScrollFactor(0).setDepth(d) as T;
    this.back = fix(scene.add.graphics(), 100);
    this.front = fix(scene.add.graphics(), 102);
    this.parts = slots.map((s) => ({
      icon: fix(scene.add.image(0, 0, '__DEFAULT'), 101),
      label: fix(heading(scene, 0, 0, '', 16).setOrigin(0.5, 1), 103),
      key: fix(body(scene, 0, 0, t(s.key), 14, C.gold, { fontStyle: '700' }), 103),
    }));
  }

  update(now: number): void {
    const { width, height } = this.scene.scale;
    const shown = this.slots.map((s) => s.visible?.() ?? true);
    let total = 0;
    this.slots.forEach((s, i) => {
      if (shown[i]) total += SIZE + (total ? GAP + (s.gapBefore ?? 0) : 0);
    });
    let x = Math.round(width / 2 - total / 2);
    const y = height - SIZE - 16;
    const [b, f] = [this.back, this.front];
    b.clear();
    f.clear();
    let first = true;
    this.slots.forEach((s, i) => {
      const { icon, label, key } = this.parts[i];
      for (const o of [icon, label, key]) o.setVisible(shown[i]);
      if (!shown[i]) return;
      if (!first) x += GAP + (s.gapBefore ?? 0);
      first = false;

      const active = s.isActive?.() ?? false;
      const p = Phaser.Math.Clamp(s.progress(now), 0, 1);
      const ready = p >= 1;
      const top = active ? 0x4a3a1e : 0x1c2b28;
      b.fillGradientStyle(top, top, INK, INK, 0.92).fillRect(x, y, SIZE, SIZE);

      const tex = s.icon();
      const has = this.scene.textures.exists(tex);
      icon.setVisible(has);
      if (has) {
        if (icon.texture.key !== tex) icon.setTexture(tex);
        icon.setDisplaySize(SIZE - 12, SIZE - 12).setPosition(x + SIZE / 2, y + SIZE / 2 - 5).setAlpha(ready || active || s.color ? 1 : 0.6);
      }
      // Recharging: a shade that sinks as it fills. The strip along the foot shows the same thing.
      if (!ready && !s.color) f.fillStyle(0x050c0c, 0.62).fillRect(x + 1, y + 1, SIZE - 2, (SIZE - 2) * (1 - p));
      f.fillStyle(INK, 0.7).fillRect(x, y + SIZE - 19, SIZE, 19);
      f.fillStyle(s.color ?? (ready ? (s.readyColor ?? 0x9fbf62) : 0xe0b36a), 0.95).fillRect(x, y + SIZE - 3, SIZE * p, 3);
      f.lineStyle(active ? 2 : 1, active ? 0xf4cd86 : 0xc79a5b, active ? 1 : 0.4).strokeRect(x + 0.5, y + 0.5, SIZE - 1, SIZE - 1);
      if (ready && s.readyColor) {
        const pulse = 0.5 + 0.5 * Math.sin(now / 160);
        f.lineStyle(3, s.readyColor, 0.35 + 0.65 * pulse).strokeRect(x - 3, y - 3, SIZE + 6, SIZE + 6);
      }
      label.setText((typeof s.label === 'string' ? s.label : s.label()).toUpperCase()).setPosition(x + SIZE / 2, y + SIZE - 2);
      label.setScale(Math.min(1, (SIZE - 6) / Math.max(1, label.width)));
      key.setPosition(x + 6, y + 3);
      x += SIZE;
    });
  }
}
