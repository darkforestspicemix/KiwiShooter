import Phaser from 'phaser';
import { FEEL, type EnemyStats } from '../config/balance';
import { Health } from '../systems/health';
import { Cooldown } from '../systems/cooldown';

/** Base predator: chases a target, takes damage, deals contact damage. Pooled, so use spawn() not new. */
export class Enemy extends Phaser.Physics.Arcade.Sprite {
  health: Health;
  readonly contact: Cooldown;
  private flashUntil = 0;
  /** Current speed, after the wave's multiplier. */
  speed: number;

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string, readonly stats: EnemyStats) {
    super(scene, x, y, texture);
    this.health = new Health(stats.maxHealth);
    this.contact = new Cooldown(stats.contactIntervalMs);
    this.speed = stats.speed;
  }

  /** Activates a pooled enemy. Multipliers come from the current wave. */
  spawn(x: number, y: number, healthMul = 1, speedMul = 1): void {
    this.enableBody(true, x, y, true, true);
    this.health = new Health(Math.round(this.stats.maxHealth * healthMul));
    this.speed = this.stats.speed * speedMul;
    this.clearTint();
    this.setDepth(8);
    const body = this.body as Phaser.Physics.Arcade.Body;
    const r = this.stats.radius;
    body.setCircle(r, this.width / 2 - r, this.height / 2 - r);
    body.setCollideWorldBounds(true);
  }

  /** Steers toward the target. Override in subclasses for other behaviours. */
  chase(target: Phaser.GameObjects.Components.Transform, now: number): void {
    if (!this.active) return;
    const angle = Phaser.Math.Angle.Between(this.x, this.y, target.x, target.y);
    this.scene.physics.velocityFromRotation(angle, this.speed, (this.body as Phaser.Physics.Arcade.Body).velocity);
    this.setRotation(angle);
    if (this.flashUntil && now >= this.flashUntil) {
      this.clearTint();
      this.flashUntil = 0;
    }
  }

  /** Returns true if this hit killed the enemy. */
  takeHit(damage: number, now: number): boolean {
    const died = this.health.damage(damage);
    if (died) {
      this.die();
    } else {
      this.setTintFill(0xffffff);
      this.flashUntil = now + FEEL.hitFlashMs;
    }
    return died;
  }

  private die(): void {
    const puff = this.scene.add.circle(this.x, this.y, this.stats.radius, 0xdddddd, 0.7).setDepth(7);
    this.scene.tweens.add({ targets: puff, scale: 2, alpha: 0, duration: 220, onComplete: () => puff.destroy() });
    this.disableBody(true, true);
  }
}
