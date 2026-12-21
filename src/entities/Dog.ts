import Phaser from 'phaser';
import { DOG, ENEMIES } from '../config/balance';
import { LungingEnemy } from './LungingEnemy';

/** Tough and hard to push. Charges in a straight line; running into a tree dazes it. */
export class Dog extends LungingEnemy {
  private dazeStars?: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    super(scene, 'dog', ENEMIES.dog, DOG.lunge, DOG.chargeSpeed, DOG.chargeDamage);
  }

  onHitObstacle(now: number): void {
    if (!this.isLunging) return;
    this.lunge.interrupt(now, DOG.wallStunMs);
    this.stunnedUntil = now + DOG.wallStunMs;
    this.velocity.set(0, 0);
    this.scene.cameras.main.shake(80, 0.003);
    this.dazeStars?.destroy();
    const stars = this.scene.add
      .text(this.x, this.y - 30, '✦ ✦', { fontFamily: 'sans-serif', fontSize: '16px', color: '#ffe27a' })
      .setOrigin(0.5)
      .setDepth(40);
    this.dazeStars = stars;
    this.scene.tweens.add({ targets: stars, angle: 360, alpha: 0, duration: DOG.wallStunMs, onComplete: () => stars.destroy() });
  }
}
