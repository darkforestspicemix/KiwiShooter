import Phaser from 'phaser';
import type { Weapon } from '../weapons/Weapon';

const SLOT_W = 96;
const SLOT_H = 46;
const GAP = 8;

/** Bottom-centre slots: key number, short name, cooldown fill, highlight on the active weapon. */
export class WeaponBar {
  private g: Phaser.GameObjects.Graphics;
  private labels: Phaser.GameObjects.Text[];

  constructor(
    private scene: Phaser.Scene,
    private weapons: readonly Weapon[],
  ) {
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(100);
    this.labels = weapons.map((w, i) =>
      scene.add
        .text(0, 0, `${i + 1}  ${w.stats.short}`, { fontFamily: 'sans-serif', fontSize: '14px', color: '#ffffff' })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(101),
    );
  }

  update(active: number, now: number): void {
    const { width, height } = this.scene.scale;
    const total = this.weapons.length * SLOT_W + (this.weapons.length - 1) * GAP;
    const x0 = width / 2 - total / 2;
    const y0 = height - SLOT_H - 14;
    this.g.clear();
    this.weapons.forEach((w, i) => {
      const x = x0 + i * (SLOT_W + GAP);
      const isActive = i === active;
      const ready = w.cooldown.progress(now);
      this.g.fillStyle(0x000000, isActive ? 0.6 : 0.4).fillRoundedRect(x, y0, SLOT_W, SLOT_H, 6);
      // Cooldown fills from the bottom.
      this.g.fillStyle(ready >= 1 ? 0x6fd04a : 0x8a8a8a, isActive ? 0.55 : 0.3);
      this.g.fillRect(x + 3, y0 + SLOT_H - 3 - (SLOT_H - 6) * ready, SLOT_W - 6, (SLOT_H - 6) * ready);
      if (isActive) this.g.lineStyle(2, 0xffe27a, 1).strokeRoundedRect(x, y0, SLOT_W, SLOT_H, 6);
      this.labels[i].setPosition(x + SLOT_W / 2, y0 + SLOT_H / 2).setAlpha(isActive ? 1 : 0.7);
    });
  }
}
