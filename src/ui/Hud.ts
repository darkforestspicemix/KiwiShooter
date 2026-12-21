import Phaser from 'phaser';
import type { Kiwi } from '../entities/Kiwi';
import type { Weapon } from '../weapons/Weapon';

/** Fixed-to-camera health bar, weapon label and score. */
export class Hud {
  private bar: Phaser.GameObjects.Graphics;
  private weaponText: Phaser.GameObjects.Text;
  private scoreText: Phaser.GameObjects.Text;
  private hint: Phaser.GameObjects.Text;

  constructor(private scene: Phaser.Scene) {
    const style = { fontFamily: 'sans-serif', fontSize: '16px', color: '#ffffff' };
    this.bar = scene.add.graphics().setScrollFactor(0).setDepth(100);
    this.weaponText = scene.add.text(16, 44, '', style).setScrollFactor(0).setDepth(100);
    this.scoreText = scene.add.text(0, 14, '', { ...style, fontSize: '20px' }).setOrigin(1, 0).setScrollFactor(0).setDepth(100);
    this.hint = scene.add
      .text(16, 0, 'WASD move · mouse aim · hold left click to fire', {
        fontFamily: 'sans-serif',
        fontSize: '14px',
        color: '#cfe8b8',
      })
      .setOrigin(0, 1)
      .setScrollFactor(0)
      .setDepth(100);
  }

  update(kiwi: Kiwi, weapon: Weapon, score: number, now: number): void {
    const { width, height } = this.scene.scale;
    const w = 220;
    const h = 18;
    const pct = Phaser.Math.Clamp(kiwi.health.fraction, 0, 1);
    this.bar.clear();
    this.bar.fillStyle(0x000000, 0.5).fillRect(14, 14, w + 4, h + 4);
    this.bar.fillStyle(pct > 0.3 ? 0x6fd04a : 0xe0583a).fillRect(16, 16, w * pct, h);
    // Weapon cooldown strip.
    this.bar.fillStyle(0xffffff, 0.8).fillRect(16, 66, 120 * weapon.cooldown.progress(now), 4);
    this.weaponText.setText(weapon.stats.name);
    this.scoreText.setText(`Score ${score}`).setX(width - 16);
    this.hint.setY(height - 12);
  }
}
