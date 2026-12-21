import Phaser from 'phaser';
import type { Kiwi } from '../entities/Kiwi';
import type { Weapon } from '../weapons/Weapon';

/** Fixed-to-camera health bar and weapon label. */
export class Hud {
  private bar: Phaser.GameObjects.Graphics;
  private weaponText: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.bar = scene.add.graphics().setScrollFactor(0).setDepth(100);
    this.weaponText = scene.add
      .text(16, 44, '', { fontFamily: 'sans-serif', fontSize: '16px', color: '#ffffff' })
      .setScrollFactor(0)
      .setDepth(100);
    scene.add
      .text(16, scene.scale.height - 28, 'WASD move · mouse aim · hold left click to fire', {
        fontFamily: 'sans-serif',
        fontSize: '14px',
        color: '#cfe8b8',
      })
      .setScrollFactor(0)
      .setDepth(100);
  }

  update(kiwi: Kiwi, weapon: Weapon, now: number): void {
    const w = 220;
    const h = 18;
    const pct = Phaser.Math.Clamp(kiwi.health / kiwi.maxHealth, 0, 1);
    this.bar.clear();
    this.bar.fillStyle(0x000000, 0.5).fillRect(14, 14, w + 4, h + 4);
    this.bar.fillStyle(0x6fd04a).fillRect(16, 16, w * pct, h);
    // Weapon cooldown strip.
    this.bar.fillStyle(0xffffff, 0.8).fillRect(16, 66, 120 * weapon.cooldown.progress(now), 4);
    this.weaponText.setText(weapon.stats.name);
  }
}
