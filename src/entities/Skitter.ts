import type Phaser from 'phaser';
import { ENEMIES, SKITTER as S } from '../config/balance';
import { edgeOfLight } from '../systems/behaviours';
import { Enemy, type Errand, type Target } from './Enemy';

/** A jumping spider: comes in hops, in packs, and stops at the edge of the light until it has plucked up its courage. */
export class Skitter extends Enemy {
  private hopping = false;
  private until = 0;
  private since = 0;
  private course = 0;
  private side = 1;
  /** When it began to dither at the edge; 0: it isn't. */
  private shySince = 0;
  private boldUntil = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'skitter', ENEMIES.skitter);
  }

  protected onSpawn(now: number): void {
    this.hopping = false;
    this.until = now + Math.random() * 300;
    this.side = Math.random() < 0.5 ? 1 : -1;
    this.shySince = 0;
    this.boldUntil = 0;
  }

  protected onKnocked(): void {
    this.hopping = false;
    this.lift = 0;
  }

  protected runErrand(errand: Errand, now: number): void {
    this.hop(errand.to, now, this.speed * errand.speedMul);
  }

  protected think(target: Target, now: number): void {
    const light = this.lured || now < this.boldUntil ? null : edgeOfLight(this, target, this.host.poolsOfLight(), S.edgePx, this.side);
    if (!light) {
      this.shySince = 0;
      return this.hop(target, now, this.speed);
    }
    if (light.at) {
      this.shySince ||= now;
      if (now - this.shySince > S.nerveMs * (0.7 + Math.random() * 0.6)) this.boldUntil = now + S.boldMs;
    }
    this.hop(light.to, now, this.speed);
  }

  private hop(to: Target, now: number, speed: number): void {
    if (now >= this.until) {
      this.hopping = !this.hopping;
      const [a, b] = S.restMs;
      this.since = now;
      this.until = now + (this.hopping ? S.hopMs : a + Math.random() * (b - a));
      this.course = this.angleTo(to) + (Math.random() * 2 - 1) * S.wander;
    }
    if (this.hopping) {
      const t = Math.min(1, (now - this.since) / S.hopMs);
      this.lift = Math.sin(t * Math.PI) * 0.75;
      if (this.distanceTo(to) < 8) this.halt();
      else this.moveAt(this.course, speed * S.hopSpeedMul);
    } else {
      this.lift = 0;
      this.halt();
      this.setRotation(this.angleTo(to));
    }
  }

  onHitObstacle(now: number): void {
    super.onHitObstacle(now);
    this.course += this.side * 1.1; // round it
  }
}
