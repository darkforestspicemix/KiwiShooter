import type Phaser from 'phaser';
import { ENEMIES, JELLYFISH as J } from '../config/balance';
import { Enemy, type Errand, type Target } from './Enemy';

/** A Jellyfish: drifts along with the others, and lights up now and then. That is when it stings. */
export class Jellyfish extends Enemy {
  private mode: 'drift' | 'warn' | 'lit' = 'drift';
  private until = 0;
  private stung = false;
  private beat = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'jellyfish', ENEMIES.jellyfish);
  }

  get swims(): number {
    return 1.8;
  }

  protected onSpawn(now: number): void {
    this.beat = Math.random() * 5000;
    this.drift(now, 0.4 + Math.random());
  }

  protected onKnocked(now: number): void {
    this.drift(now, 0.6);
  }

  protected runErrand(errand: Errand, now: number): void {
    this.bob(now);
    super.runErrand(errand, now);
  }

  protected think(target: Target, now: number): void {
    this.bob(now);
    // It pulses: a push, and a glide.
    const push = 0.55 + 0.9 * Math.max(0, Math.sin((now + this.beat) / 260));
    this.chaseToward(target, this.speed * push * (this.mode === 'lit' ? 0.7 : 1), now, Math.sin((now + this.beat) / 1100) * J.sway);
    if (this.mode === 'lit' && !this.stung && this.host.hitAlong(this, this, J.stingPx, J.stingDamage)) {
      this.stung = true;
      this.host.playAt('sting', this.x, this.y);
      this.host.numbKiwi(J.numbMul, J.numbMs);
    }
    if (now < this.until) return;
    if (this.mode === 'drift') {
      this.mode = 'warn';
      this.until = now + J.warnMs * this.host.difficulty.warn;
      this.setScale(0.88, 1.12);
    } else if (this.mode === 'warn') {
      this.mode = 'lit';
      this.stung = false;
      this.until = now + J.litMs;
      this.setTexture('jellyfish-lit').setScale(1.08);
      if (this.distanceTo(target) < 300) this.host.playAt('fizz', this.x, this.y, 0.6);
    } else this.drift(now, this.host.difficulty.rest);
  }

  private bob(now: number): void {
    this.lift = 0.35 + 0.22 * Math.sin((now + this.beat) / 380);
  }

  private drift(now: number, mul: number): void {
    this.mode = 'drift';
    this.until = now + J.driftMs * mul;
    this.setTexture('jellyfish').setScale(1);
  }
}
