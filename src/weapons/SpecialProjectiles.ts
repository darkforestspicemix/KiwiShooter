import Phaser from 'phaser';
import { steerToward } from '../systems/aiming';

type Pos = { x: number; y: number };
type Hittable = object;

/** Projectiles that decide for themselves what they can hit (piercing, homing). Not pooled: they are few. */
export interface SpecialProjectile extends Phaser.Physics.Arcade.Image {
  damage: number;
  /** May this projectile damage `target` now? */
  canHit(target: Hittable): boolean;
  /** Called after it damaged `target`. Returns true if the projectile is used up. */
  onHit(target: Hittable): boolean;
}

/** Flies out to its range, then homes back to its owner. Hits each enemy at most once per pass. */
export class BoomerangShot extends Phaser.Physics.Arcade.Image implements SpecialProjectile {
  private returning = false;
  private travelled = 0;
  private age = 0;
  private hitThisPass = new Set<Hittable>();

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private angle0: number,
    private speed: number,
    private returnSpeed: number,
    private range: number,
    public damage: number,
    private owner: Pos,
  ) {
    super(scene, x, y, 'boomerang');
    this.setDepth(30);
  }

  /** Call after adding it to a physics group. */
  launch(): void {
    this.scene.physics.velocityFromRotation(this.angle0, this.speed, (this.body as Phaser.Physics.Arcade.Body).velocity);
  }

  canHit(target: Hittable): boolean {
    return !this.hitThisPass.has(target);
  }

  onHit(target: Hittable): boolean {
    this.hitThisPass.add(target);
    return false; // passes through
  }

  preUpdate(_time: number, delta: number): void {
    this.age += delta;
    this.rotation += delta * 0.025;
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (!this.returning) {
      this.travelled += (this.speed * delta) / 1000;
      if (this.travelled >= this.range) {
        this.returning = true;
        this.hitThisPass.clear(); // the way back can hit them again
      }
    } else {
      const a = Phaser.Math.Angle.Between(this.x, this.y, this.owner.x, this.owner.y);
      this.scene.physics.velocityFromRotation(a, this.returnSpeed, body.velocity);
      if (Phaser.Math.Distance.Between(this.x, this.y, this.owner.x, this.owner.y) < 26) this.destroy();
    }
    if (this.active && this.age > 4000) this.destroy(); // safety
  }
}

/** A beetle that steers toward the nearest enemy within range. */
export class HuhuBeetle extends Phaser.Physics.Arcade.Image implements SpecialProjectile {
  private heading: number;
  private age = 0;
  private target: Pos | null = null;
  private retargetIn = 0;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    angle: number,
    private speed: number,
    private turnRate: number, // rad/s
    private seekRange: number,
    private lifetimeMs: number,
    public damage: number,
    private findTarget: (x: number, y: number, range: number) => (Pos & { active: boolean }) | null,
    texture = 'huhu',
  ) {
    super(scene, x, y, texture);
    this.heading = angle;
    this.setDepth(30);
  }

  canHit(): boolean {
    return true;
  }

  onHit(): boolean {
    return true;
  }

  preUpdate(_time: number, delta: number): void {
    this.age += delta;
    if (this.age >= this.lifetimeMs) return void this.destroy();
    this.retargetIn -= delta;
    if (this.retargetIn <= 0 || (this.target && !(this.target as { active?: boolean }).active)) {
      this.target = this.findTarget(this.x, this.y, this.seekRange);
      this.retargetIn = 150;
    }
    if (this.target) {
      const desired = Phaser.Math.Angle.Between(this.x, this.y, this.target.x, this.target.y);
      this.heading = steerToward(this.heading, desired, (this.turnRate * delta) / 1000);
    }
    this.setRotation(this.heading);
    this.scene.physics.velocityFromRotation(this.heading, this.speed, (this.body as Phaser.Physics.Arcade.Body).velocity);
    this.setAlpha(this.age > this.lifetimeMs - 250 ? (this.lifetimeMs - this.age) / 250 : 1);
  }
}
