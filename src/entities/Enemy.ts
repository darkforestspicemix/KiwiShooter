import Phaser from 'phaser';
import { FEEL, WORLD, type EnemyKind, type EnemyStats } from '../config/balance';
import type { Difficulty } from '../config/difficulty';
import type { SfxName } from '../audio/sfx';
import { Health } from '../systems/health';
import { Cooldown } from '../systems/cooldown';
import { Detour } from '../systems/detour';
import type { StatusIcon, ViewEvent } from '../view/types';

export type Target = { x: number; y: number };

const WARN: Partial<Record<EnemyKind, [SfxName, number]>> = {
  cat: ['warn-cat', 1], dog: ['warn-dog', 1], boar: ['roar-boar', 0.45], matriarch: ['roar-matriarch', 0.4], bighog: ['roar-bighog', 0.45],
};

/** What enemies may ask of the game scene. */
export interface EnemyHost {
  /** How hard this run is. Fixed for as long as the scene lives. */
  readonly difficulty: Difficulty;
  fireEnemyShot(x: number, y: number, angle: number, speed: number, range: number, damage: number, texture?: string): void;
  /** A hit was mostly blocked (spines): show it. */
  blocked(x: number, y: number): void;
  /** Boss ground-pound: hurts the kiwi if inside the radius. */
  bossStomp(x: number, y: number, radius: number, damage: number): void;
  /** Boss calls in minions (rats by default) around a point; returns how many came. */
  bossSummon(x: number, y: number, count: number, kind?: EnemyKind): number;
  /** How many of `kind` (rats by default) are on the map right now. */
  ratsAlive(kind?: EnemyKind): number;
  /** Plays a sound where the enemy is. */
  playAt(name: SfxName, x: number, y: number, gain?: number): void;
  /** Announces a visual effect (warning rings) so every view can show it. */
  emitView(e: ViewEvent): void;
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
  /** Shows "!" before an attack, or stars while dazed. */
  private statusIcon: Phaser.GameObjects.Image;
  private dazedUntil = 0;
  private detour = new Detour();
  /** True while it can't be hit or touched (the Matriarch underground). */
  untargetable = false;
  /** Set by the scene each frame: 1 normally, lower while wading through the tide. */
  terrainMul = 1;
  private chillUntil = 0;
  private chillMul = 1;
  private chillFactor = 1;
  private chillTinted = false;

  constructor(scene: Phaser.Scene, texture: string, readonly stats: EnemyStats) {
    super(scene, 0, 0, texture);
    this.health = new Health(stats.maxHealth);
    this.contact = new Cooldown(stats.contactIntervalMs);
    this.speed = stats.speed;
    this.statusIcon = scene.add.image(0, 0, 'alert').setDepth(40).setVisible(false);
  }

  get kind() {
    return this.stats.kind;
  }

  /** The icon over its head, for views: "!" before an attack, stars while dazed. */
  get status(): StatusIcon {
    if (!this.statusIcon.visible) return null;
    return this.statusIcon.texture.key === 'dizzy' ? 'dizzy' : 'alert';
  }

  /** True while winding up an attack (the "!" is showing). */
  get telegraphing(): boolean {
    return this.statusIcon.visible && this.statusIcon.texture.key === 'alert';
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
    this.dazedUntil = 0;
    this.detour.reset();
    this.untargetable = false;
    this.chillUntil = 0;
    this.chillFactor = 1;
    this.chillTinted = false;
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
      this.chillTinted = false;
      this.flashUntil = 0;
    }
    // Frost: slower, and tinted icy blue while it lasts.
    const chilled = now < this.chillUntil;
    this.chillFactor = chilled ? this.chillMul : 1;
    if (!this.flashUntil && chilled !== this.chillTinted) {
      if (chilled) this.setTint(0xa8dcff);
      else this.clearTint();
      this.chillTinted = chilled;
    }
    if (this.dazedUntil && now >= this.dazedUntil) {
      this.dazedUntil = 0;
      this.statusIcon.setVisible(false);
    }
    if (this.statusIcon.visible) {
      this.statusIcon.setPosition(this.x, this.y - this.stats.radius - 16);
      if (this.dazedUntil) this.statusIcon.setRotation(now / 150);
    }
    if (now < this.stunnedUntil) return; // keep sliding from the knockback
    this.think(target, now);
  }

  /** Shoves the enemy along `angle`; it stops acting for `stunMs` (both scaled by knockback resistance). */
  knock(angle: number, speed: number, stunMs: number, now: number, minTaken = 0): void {
    const push = speed * Math.max(this.stats.knockbackTaken, minTaken);
    if (!this.active || push <= 0) return;
    this.scene.physics.velocityFromRotation(angle, push, this.velocity);
    this.stunnedUntil = Math.max(this.stunnedUntil, now + stunMs * this.stats.knockbackTaken);
    this.onKnocked(now);
  }

  /** Frost Flinger: move at `mul` of normal speed for `ms`. Immovable enemies (bosses) feel half of it. */
  chill(mul: number, ms: number, now: number): void {
    const resist = this.stats.knockbackTaken === 0 ? 0.5 : 1;
    this.chillMul = 1 - (1 - mul) * resist;
    this.chillUntil = Math.max(this.chillUntil, now + ms);
  }

  /** Stops the enemy for `ms` regardless of resistance, with stars over its head. */
  daze(ms: number, now: number): void {
    if (!this.active) return;
    this.stunnedUntil = Math.max(this.stunnedUntil, now + ms);
    this.dazedUntil = Math.max(this.dazedUntil, now + ms);
    this.statusIcon.setTexture('dizzy').setRotation(0).setVisible(true).setPosition(this.x, this.y - this.stats.radius - 16);
    this.onKnocked(now);
  }

  /**
   * Returns true if this hit killed the enemy. `fromAngle` is the direction the shot was travelling,
   * when known (used by enemies that block hits from the front).
   */
  takeHit(damage: number, now: number, _fromAngle?: number): boolean {
    const died = this.health.damage(damage);
    if (died) {
      this.die();
    } else {
      this.setTintFill(0xffffff);
      this.flashUntil = now + FEEL.hitFlashMs;
    }
    return died;
  }

  /** The scene calls this every frame the enemy pushes against a tree, rock or log. */
  onHitObstacle(now: number, _obstacle?: { x: number; y: number }): void {
    this.detour.blocked(now);
  }

  // --- for subclasses ---

  protected onSpawn(_now: number): void {}
  protected onDeath(): void {}
  protected onKnocked(_now: number): void {}

  /** Default behaviour: run at the target. */
  protected think(target: Target, now: number): void {
    this.chaseToward(target, this.speed, now);
  }

  /** Heads for the target, sliding round trees and logs on the way (see Detour). */
  protected chaseToward(target: Target, speed: number, now: number, extraAngle = 0): void {
    const r = this.stats.radius + 2;
    const atMapEdge = this.x <= r || this.y <= r || this.x >= WORLD.width - r || this.y >= WORLD.height - r;
    const detour = this.detour.offset(now, this, atMapEdge);
    this.moveAt(this.angleTo(target) + (detour !== 0 ? detour : extraAngle), speed);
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
    this.scene.physics.velocityFromRotation(angle, speed * this.chillFactor * this.terrainMul, this.velocity);
    if (face) this.setRotation(angle);
  }

  protected halt(): void {
    this.velocity.set(0, 0);
  }

  protected showAlert(on: boolean): void {
    if (this.dazedUntil) return; // stars win over "!"
    if (on && !this.statusIcon.visible) this.warnSound();
    this.statusIcon.setTexture('alert').setRotation(0).setVisible(on).setPosition(this.x, this.y - this.stats.radius - 16);
  }

  /** Heard when the "!" appears, so an attack from off the screen gives itself away. */
  protected warnSound(): void {
    const name = WARN[this.kind];
    if (name) this.host.playAt(name[0], this.x, this.y, name[1]);
  }

  protected get host(): EnemyHost {
    return this.scene as unknown as EnemyHost;
  }

  private die(): void {
    this.onDeath();
    this.dazedUntil = 0;
    this.statusIcon.setVisible(false);
    const puff = this.scene.add.circle(this.x, this.y, this.stats.radius, 0xdddddd, 0.7).setDepth(7);
    this.scene.tweens.add({ targets: puff, scale: 2, alpha: 0, duration: 220, onComplete: () => puff.destroy() });
    this.disableBody(true, true);
  }
}
