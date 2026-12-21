import Phaser from 'phaser';

export interface Slot {
  label: string | (() => string);
  /** Hidden slots take no space (e.g. the temporary crate-weapon slot). */
  visible?(): boolean;
  /** Fixed fill colour instead of the ready/cooldown colours (e.g. a draining timer). */
  color?: number;
  /** 0 → 1; 1 means ready. */
  progress(now: number): number;
  isActive?(): boolean;
  /** Fill colour when ready; ready slots with this set also pulse. */
  readyColor?: number;
  /** Extra space before this slot, to group weapons apart from abilities. */
  gapBefore?: number;
}

const SLOT_W = 104;
const SLOT_H = 46;
const GAP = 8;

/** Bottom-centre bar: weapons and abilities with cooldown fills. */
export class SlotBar {
  private g: Phaser.GameObjects.Graphics;
  private labels: Phaser.GameObjects.Text[];

  constructor(
    private scene: Phaser.Scene,
    private slots: Slot[],
  ) {
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(100);
    this.labels = slots.map((s) =>
      scene.add
        .text(0, 0, typeof s.label === 'string' ? s.label : '', { fontFamily: 'sans-serif', fontSize: '14px', color: '#ffffff' })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(101),
    );
  }

  update(now: number): void {
    const { width, height } = this.scene.scale;
    const shown = this.slots.map((s) => s.visible?.() ?? true);
    let total = 0;
    let first = true;
    this.slots.forEach((s, i) => {
      if (!shown[i]) return;
      total += SLOT_W + (first ? 0 : GAP + (s.gapBefore ?? 0));
      first = false;
    });
    let x = width / 2 - total / 2;
    const y0 = height - SLOT_H - 14;
    this.g.clear();
    first = true;
    this.slots.forEach((s, i) => {
      this.labels[i].setVisible(shown[i]);
      if (!shown[i]) return;
      if (!first) x += GAP + (s.gapBefore ?? 0);
      first = false;
      if (typeof s.label !== 'string') this.labels[i].setText(s.label());
      const active = s.isActive?.() ?? false;
      const p = Phaser.Math.Clamp(s.progress(now), 0, 1);
      const ready = p >= 1;
      this.g.fillStyle(0x000000, active ? 0.6 : 0.4).fillRoundedRect(x, y0, SLOT_W, SLOT_H, 6);
      const fill = s.color ?? (ready ? (s.readyColor ?? 0x6fd04a) : 0x8a8a8a);
      this.g.fillStyle(fill, active || (ready && s.readyColor) ? 0.6 : 0.3);
      this.g.fillRect(x + 3, y0 + SLOT_H - 3 - (SLOT_H - 6) * p, SLOT_W - 6, (SLOT_H - 6) * p);
      if (active) this.g.lineStyle(2, 0xffe27a, 1).strokeRoundedRect(x, y0, SLOT_W, SLOT_H, 6);
      if (ready && s.readyColor) {
        const pulse = 0.5 + 0.5 * Math.sin(now / 120);
        this.g.lineStyle(3, s.readyColor, pulse).strokeRoundedRect(x - 2, y0 - 2, SLOT_W + 4, SLOT_H + 4, 8);
      }
      this.labels[i].setPosition(x + SLOT_W / 2, y0 + SLOT_H / 2).setAlpha(active || ready ? 1 : 0.7);
      x += SLOT_W;
    });
  }
}
