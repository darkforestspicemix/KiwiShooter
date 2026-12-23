import Phaser from 'phaser';
import { ENEMIES, POSSUM } from '../config/balance';
import { Cooldown } from '../systems/cooldown';
import { rangeIntent } from '../systems/behaviours';
import { Enemy, type Target } from './Enemy';

/** Keeps its distance, strafes, and throws. Trees and logs block its shots. */
export class Possum extends Enemy {
  private throwCooldown = new Cooldown(POSSUM.throwIntervalMs * this.host.difficulty.rest);
  private throwAt = 0; // > 0 while winding up a throw
  private strafeDir = 1;
  private nextFlip = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'possum', ENEMIES.possum);
  }

  protected onSpawn(now: number): void {
    this.throwCooldown.tryUse(now); // no throw the moment it appears
    this.throwAt = 0;
    this.strafeDir = Math.random() < 0.5 ? 1 : -1;
    this.nextFlip = now + POSSUM.strafeFlipMs;
  }

  protected onKnocked(): void {
    this.throwAt = 0; // knocked out of a throw
    this.setScale(1);
  }

  protected think(target: Target, now: number): void {
    const angle = this.angleTo(target);
    const dist = this.distanceTo(target);

    if (this.throwAt > 0) {
      this.halt();
      this.setRotation(angle);
      if (now >= this.throwAt) {
        this.throwAt = 0;
        this.setScale(1);
        this.host.fireEnemyShot(this.x, this.y, angle, POSSUM.shotSpeed, POSSUM.shotRange, POSSUM.shotDamage);
      }
      return;
    }

    if (dist <= POSSUM.throwRange && this.throwCooldown.tryUse(now)) {
      this.throwAt = now + POSSUM.throwWindupMs * this.host.difficulty.warn;
      this.setScale(1.15); // rears up
      this.host.playAt('warn-possum', this.x, this.y);
      this.halt();
      return;
    }

    if (now >= this.nextFlip) {
      this.strafeDir *= -1;
      this.nextFlip = now + POSSUM.strafeFlipMs;
    }

    switch (rangeIntent(dist, POSSUM.minRange, POSSUM.maxRange)) {
      case 'approach':
        this.chaseToward(target, this.speed, now);
        break;
      case 'retreat':
        this.moveAt(angle + Math.PI, this.speed * 0.9, false);
        this.setRotation(angle);
        break;
      case 'hold':
        this.moveAt(angle + (Math.PI / 2) * this.strafeDir, this.speed * POSSUM.strafeSpeedMul, false);
        this.setRotation(angle);
        break;
    }
  }
}
