import Phaser from 'phaser';
import { ENEMIES, STOAT } from '../config/balance';
import { Enemy, type Target } from './Enemy';

/** Fast and slippery: weaves side to side on the way in, then commits when close. Comes in packs. */
export class Stoat extends Enemy {
  private phase = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'stoat', ENEMIES.stoat);
  }

  protected onSpawn(): void {
    this.phase = Math.random() * Math.PI * 2; // a pack doesn't weave in step
  }

  protected think(target: Target, now: number): void {
    const close = this.distanceTo(target) < 130;
    const weave = close ? 0 : Math.sin((now / STOAT.weavePeriodMs) * Math.PI * 2 + this.phase) * STOAT.weaveAmplitude;
    this.chaseToward(target, this.speed, now, weave);
  }
}
