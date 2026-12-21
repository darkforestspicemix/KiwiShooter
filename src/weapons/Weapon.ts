import Phaser from 'phaser';
import type { WeaponStats } from '../config/balance';
import { Cooldown } from '../systems/cooldown';
import { Bullet } from './Bullet';

export class Weapon {
  readonly cooldown: Cooldown;

  constructor(
    readonly stats: WeaponStats,
    private bullets: Phaser.Physics.Arcade.Group,
  ) {
    this.cooldown = new Cooldown(stats.fireIntervalMs);
  }

  /** Fires if off cooldown. Returns true if it fired. */
  tryFire(now: number, origin: Phaser.Math.Vector2, angle: number): boolean {
    if (!this.cooldown.tryUse(now)) return false;
    const { pellets, spreadDeg, bulletSpeed, rangePx, damage } = this.stats;
    const spread = Phaser.Math.DegToRad(spreadDeg);
    for (let i = 0; i < pellets; i++) {
      // Even fan for multi-pellet weapons, small random jitter for single shots.
      const offset =
        pellets > 1 ? -spread / 2 + (spread * i) / (pellets - 1) : Phaser.Math.FloatBetween(-spread / 2, spread / 2);
      const bullet = this.bullets.get(origin.x, origin.y) as Bullet | null;
      if (!bullet) break; // pool exhausted
      bullet.fire(origin.x, origin.y, angle + offset, bulletSpeed, rangePx, damage);
    }
    return true;
  }
}
