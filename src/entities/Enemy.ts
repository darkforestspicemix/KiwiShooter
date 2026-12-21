import Phaser from 'phaser';
import { FEEL, type EnemyStats } from '../config/balance';
import { Health } from '../systems/health';
import { Cooldown } from '../systems/cooldown';

export type Target = { x: number; y: number };

/** What enemies may ask of the game scene. */
export interface EnemyHost {
  fireEnemyShot(x: number, y: number, angle: number, speed: number, range: number, damage: number): void;
}

/**
 * Base predator. Pooled: create once, then spawn() to reuse.
 * Subclasses override think() for their behaviour; the base handles hit flash, knockback stun and death.
 */
export class Enemy extends Phaser.Physics.Arcade.Sprite {
  health: Health;
  readonly contact: Cooldown;
  /** Current speed, after the wave's multiplier. */
  speed: number;
  private flashUntil = 0;
  protected stunnedUntil = 0;
  private alertIcon: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, texture: string, readonly stats: EnemyStats) {
    super(scene, 0, 0, texture);
    this.health = new Health(stats.maxHealth);
    this.contact = new Cooldown(stats.contactIntervalMs);
    this.speed = stats.speed;
    this.alertIcon = scene.add.image(0, 0, 'alert').setDepth(40).setVisible(false);
  }

  get kind() {
    return this.stats.kind;
  }

  /** Damage dealt on touching the kiwi; lunging enemies hit harder. */
  get contactDamage(): number {
    return this.stats.contactDamage;
  }

  /** Activates a pooled enemy. Multipliers come from the current wave. */
  spawn(x: number, y: number, healthMul: number, speedMul: number, now: number): void {
    this.enableBody(true, x, y, true, true);
    this.health = new Health(Math.round(this.stats.maxHealth * healthMul));
    this.speed = this.stats.speed * speedMul;
    this.stunnedUntil = 0;
    this.flashUntil = 0;
    this.clearTint();
    this.setScale(1);
    this.setDepth(8);
    this.showAlert(false);
    const body = this.body as Phaser.Physics.Arcade.Body;
    const r = this.stats.radius;
    body.setCircle(r, this.width / 2 - r, this.height / 2 - r);
    body.setCollideWorldBounds(true);
    this.onSpawn(now);
  }

  /** Called once per frame by the scene. */
  tick(target: Target, now: number): void {
    if (!this.active) return;
    if (this.flashUntil && now >= this.flashUntil) {
      this.clearTint();
      this.flashUntil = 0;
    }
    if (this.alertIcon.visible) this.alertIcon.setPosition(this.x, this.y - this.stats.radius - 16);
    if (now < this.stunnedUntil) return; // keep sliding from the knockback
    this.think(target, now);
  }

  /** Shoves the enemy along `angle`; it stops acting for `stunMs`. */
  knock(angle: number, speed: number, stunMs: number, now: number): void {
    const push = speed * this.stats.knockbackTaken;
    if (!this.active || push <= 0) return;
    this.scene.physics.velocityFromRotation(angle, push, this.velocity);
    this.stunnedUntil = Math.max(this.stunnedUntil, now + stunMs * this.stats.knockbackTaken);
    this.onKnocked(now);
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

  /** The scene calls this when the enemy runs into a tree or log. */
  onHitObstacle(_now: number): void {}

  // --- for subclasses ---

  protected onSpawn(_now: number): void {}
  protected onKnocked(_now: number): void {}

  /** Default behaviour: run straight at the target. */
  protected think(target: Target, _now: number): void {
    this.moveAt(this.angleTo(target), this.speed);
  }

  protected get velocity(): Phaser.Math.Vector2 {
    return (this.body as Phaser.Physics.Arcade.Body).velocity;
  }

  protected angleTo(t: Target): number {
    return Phaser.Math.Angle.Between(this.x, this.y, t.x, t.y);
  }

  protected distanceTo(t: Target): number {
    return Phaser.Math.Distance.Between(this.x, this.y, t.x, t.y);
  }

  protected moveAt(angle: number, speed: number, face = true): void {
    this.scene.physics.velocityFromRotation(angle, speed, this.velocity);
    if (face) this.setRotation(angle);
  }

  protected halt(): void {
    this.velocity.set(0, 0);
  }

  protected showAlert(on: boolean): void {
    this.alertIcon.setVisible(on).setPosition(this.x, this.y - this.stats.radius - 16);
  }

  protected get host(): EnemyHost {
    return this.scene as unknown as EnemyHost;
  }

  private die(): void {
    this.showAlert(false);
    const puff = this.scene.add.circle(this.x, this.y, this.stats.radius, 0xdddddd, 0.7).setDepth(7);
    this.scene.tweens.add({ targets: puff, scale: 2, alpha: 0, duration: 220, onComplete: () => puff.destroy() });
    this.disableBody(true, true);
  }
}
