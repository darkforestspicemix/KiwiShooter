import Phaser from 'phaser';
import type { BulletWeaponStats } from '../config/balance';
import { pelletAngles } from '../systems/aiming';
import { Bullet } from './Bullet';
import { Weapon } from './Weapon';

/** Straight-flying pellets: the Fern Flinger and the Kauri Scatter. */
export class BulletWeapon extends Weapon<BulletWeaponStats> {
  constructor(
    stats: BulletWeaponStats,
    private bullets: Phaser.Physics.Arcade.Group,
  ) {
    super(stats);
  }

  protected fire(origin: Phaser.Math.Vector2, angle: number): void {
    const { pellets, spreadDeg, bulletSpeed, rangePx, damage, texture, knockback, stunMs, pierce, slowMul, slowMs, bounces, burnDamage, burnMs, chain, chainRange, chainMul, splashRadius, splashMul, hitRadius, venom, parry, shards, freeze, crack, dizzyMs, rehitMs } = this.stats;
    for (const a of pelletAngles(angle, pellets, Phaser.Math.DegToRad(spreadDeg), Math.random)) {
      const bullet = this.bullets.get(origin.x, origin.y) as Bullet | null;
      if (!bullet) break; // pool exhausted
      // Small speed variation so a scatter blast doesn't look like a rigid line.
      const speed = pellets > 1 ? bulletSpeed * Phaser.Math.FloatBetween(0.9, 1.05) : bulletSpeed;
      bullet.fire(origin.x, origin.y, a, speed, rangePx, damage, texture, knockback, stunMs, pierce ?? 0, slowMul ?? 1, slowMs ?? 0, bounces ?? 0);
      Object.assign(bullet, { burnDamage: burnDamage ?? 0, burnMs: burnMs ?? 0, chain: chain ?? 0, chainRange: chainRange ?? 0, chainMul: chainMul ?? 0, splashRadius: splashRadius ?? 0, splashMul: splashMul ?? 0, venom: venom ?? 0, parry: parry ?? false, shards: shards ?? null, freeze: freeze ?? null, crack: crack ?? false, dizzyMs: dizzyMs ?? 0, rehitMs: rehitMs ?? 0 });
      if (shards) bullet.onBurst = (b) => this.burst(b);
      if (hitRadius) bullet.widen(hitRadius);
    }
  }

  /** Needles all round. They don't hit whoever the ball itself just did. */
  private burst(from: Bullet): void {
    const { count, mul, rangePx } = this.stats.shards!;
    const { x, y } = from;
    const hit = [...from.hits];
    const turn = Math.random() * Math.PI;
    for (let i = 0; i < count; i++) {
      const needle = this.bullets.get(x, y) as Bullet | null;
      if (!needle) return;
      needle.fire(x, y, turn + (i / count) * Math.PI * 2, 620, rangePx, this.stats.damage * mul, 'needle');
      for (const h of hit) needle.hits.add(h);
    }
  }
}
