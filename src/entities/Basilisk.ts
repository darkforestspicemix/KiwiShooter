import Phaser from 'phaser';
import { BASILISK as B, ENEMIES, WORLD } from '../config/balance';
import { Enemy, type Errand, type Target } from './Enemy';

/** Runs, on land and water alike, stops to spit a fan, gets its breath back, and is off again. */
export class Basilisk extends Enemy {
  private mode: 'run' | 'aim' | 'rest' = 'run';
  private until = 0;
  private to: Target = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene) {
    super(scene, 'basilisk', ENEMIES.basilisk);
  }

  get native(): boolean {
    return true;
  }

  protected onSpawn(): void {
    this.mode = 'rest';
    this.until = 0;
  }

  protected onKnocked(now: number): void {
    this.setScale(1);
    this.showAlert(false);
    this.mode = 'rest';
    this.until = now + 300;
  }

  protected runErrand(errand: Errand, now: number): void {
    this.setScale(1);
    this.chaseToward(errand.to, this.speed * errand.speedMul, now);
  }

  protected think(target: Target, now: number): void {
    const d = this.distanceTo(target);
    if (this.mode === 'run') {
      if (this.distanceTo(this.to) > 18 && now < this.until) return this.chaseToward(this.to, this.speed * 1.25, now);
      if (d > B.spitRange) return this.run(target, now);
      this.mode = 'aim';
      this.until = now + B.spitWarnMs * this.host.difficulty.warn;
      this.setScale(1.12); // up on its hind legs, crest open
      this.showAlert(true);
    }
    this.halt();
    this.setRotation(this.angleTo(target));
    if (now < this.until) return;
    if (this.mode === 'rest') return this.run(target, now);
    this.showAlert(false);
    this.setScale(1);
    const arc = Phaser.Math.DegToRad(B.spitArcDeg);
    for (let i = 0; i < B.spitCount; i++) this.host.fireEnemyShot(this.x, this.y, this.rotation - arc / 2 + (arc * i) / (B.spitCount - 1), B.spitSpeed, B.spitShotRange, B.spitDamage, 'spit');
    this.mode = 'rest';
    this.until = now + B.restMs * this.host.difficulty.rest;
  }

  /** Off to another side of the kiwi, at spitting distance. */
  private run(target: Target, now: number): void {
    const a = Math.atan2(this.y - target.y, this.x - target.x) + (Math.random() < 0.5 ? 1 : -1) * (0.6 + Math.random() * 0.8);
    const r = B.nearPx + Math.random() * (B.farPx - B.nearPx);
    const m = this.stats.radius + 12;
    this.to = { x: Phaser.Math.Clamp(target.x + Math.cos(a) * r, m, WORLD.width - m), y: Phaser.Math.Clamp(target.y + Math.sin(a) * r, m, WORLD.height - m) };
    const [lo, hi] = B.runMs;
    this.mode = 'run';
    this.until = now + lo + Math.random() * (hi - lo) + Math.max(0, this.distanceTo(target) - B.spitRange) * 4;
    this.setScale(1);
  }
}
