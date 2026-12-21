import Phaser from 'phaser';
import { DOG, ENEMIES } from '../config/balance';
import { LungingEnemy } from './LungingEnemy';

/** Tough and hard to push. Charges in a straight line; running into a tree dazes it. */
export class Dog extends LungingEnemy {
  constructor(scene: Phaser.Scene) {
    super(scene, 'dog', ENEMIES.dog, DOG.lunge, DOG.chargeSpeed, DOG.chargeDamage);
  }

  onHitObstacle(now: number): void {
    if (!this.isLunging) return super.onHitObstacle(now);
    this.lunge.interrupt(now, DOG.wallStunMs);
    this.velocity.set(0, 0);
    this.daze(DOG.wallStunMs, now);
    this.scene.cameras.main.shake(80, 0.003);
  }
}
