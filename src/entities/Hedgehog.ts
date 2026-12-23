import Phaser from 'phaser';
import { ENEMIES, HEDGEHOG } from '../config/balance';
import { Enemy, type Errand, type Target } from './Enemy';

/** Slow and spiny. Curls into a ball when hit (half damage), then needs a moment before it can curl again. */
export class Hedgehog extends Enemy {
  private curledUntil = 0;
  private canCurlAt = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'hedgehog', ENEMIES.hedgehog);
  }

  get curled(): boolean {
    return this.texture.key === 'hedgehog-curled';
  }

  protected onSpawn(): void {
    this.curledUntil = 0;
    this.canCurlAt = 0;
    this.setTexture('hedgehog');
  }

  takeHit(damage: number, now: number, fromAngle?: number): boolean {
    const curled = now < this.curledUntil;
    const died = super.takeHit(curled ? damage * HEDGEHOG.curledDamageMul : damage, now, fromAngle);
    if (!died && !curled && now >= this.canCurlAt) {
      this.curledUntil = now + HEDGEHOG.curlMs;
      this.canCurlAt = this.curledUntil + HEDGEHOG.curlCooldownMs;
      this.setTexture('hedgehog-curled');
      this.halt();
    }
    return died;
  }

  protected runErrand(errand: Errand, now: number): void {
    if (now < this.curledUntil) return this.halt();
    if (this.curled) this.setTexture('hedgehog');
    super.runErrand(errand, now);
  }

  protected think(target: Target, now: number): void {
    if (now < this.curledUntil) return this.halt();
    if (this.curled) this.setTexture('hedgehog');
    this.chaseToward(target, this.speed, now);
  }
}
