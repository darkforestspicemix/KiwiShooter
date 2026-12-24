import type Phaser from 'phaser';
import { CRAB as C, ENEMIES } from '../config/balance';
import { Enemy, type Errand, type Target } from './Enemy';

/** The Shore Crab: sideways everywhere, round the kiwi, then in with both claws. Hard on top, helpless on its back. */
export class Crab extends Enemy {
  private mode: 'scuttle' | 'raise' | 'dash' | 'rest' | 'flipped' = 'scuttle';
  private until = 0;
  private again = 0;
  private side = 1;
  private course = 0;
  private left = 0;
  private last: Target = { x: 0, y: 0 };
  private held = false;
  private clinkAt = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'crab', ENEMIES.crab);
  }

  get swims(): number {
    return 1;
  }

  get contactDamage(): number {
    if (this.mode === 'flipped') return 0;
    return this.mode === 'dash' ? (this.held ? 0 : C.pinchDamage) : super.contactDamage;
  }

  onTouch(now: number): void {
    if (this.mode !== 'dash' || this.held) return;
    this.held = true;
    this.left = 0;
    this.host.playAt('snap', this.x, this.y);
    this.host.holdKiwi(C.holdMul, C.holdMs);
    this.again = now + C.againMs;
  }

  protected onSpawn(now: number): void {
    this.side = Math.random() < 0.5 ? 1 : -1;
    this.again = now + 800 + Math.random() * 900;
    this.scuttle();
  }

  protected onKnocked(now: number): void {
    this.showAlert(false);
    if (this.mode === 'flipped') return;
    if (this.mode !== 'scuttle') this.again = now + 900;
    this.scuttle();
  }

  knock(angle: number, speed: number, stunMs: number, now: number, minTaken = 0): void {
    super.knock(angle, speed, stunMs, now, minTaken);
    if (speed >= C.flipPush) this.crack(now);
  }

  /** Over it goes. */
  crack(now: number): void {
    if (!this.active || this.leaving) return;
    if (this.mode !== 'flipped') this.host.playAt('clack', this.x, this.y);
    this.showAlert(false);
    this.mode = 'flipped';
    this.until = Math.max(this.until, now + C.flipMs);
    this.setTexture('crab-flipped').setScale(1);
  }

  takeHit(damage: number, now: number, fromAngle?: number): boolean {
    if (this.mode === 'flipped') return super.takeHit(damage * C.bellyMul, now, fromAngle);
    if (now >= this.clinkAt) {
      this.clinkAt = now + 260;
      this.host.blocked(this.x, this.y);
    }
    return super.takeHit(damage * C.shell, now, fromAngle);
  }

  protected runErrand(errand: Errand, now: number): void {
    if (this.mode === 'flipped' && now < this.until) return this.halt();
    if (this.mode !== 'scuttle') this.scuttle();
    super.runErrand(errand, now);
    this.setRotation(this.rotation + (this.side * Math.PI) / 2);
  }

  protected think(target: Target, now: number): void {
    const { warn, rest } = this.host.difficulty;
    const d = this.distanceTo(target);
    switch (this.mode) {
      case 'scuttle':
        if (d < C.pinchRange && now >= this.again) {
          this.mode = 'raise';
          this.until = now + C.raiseMs * warn;
          this.halt();
          this.setScale(0.9, 1.1);
          return this.showAlert(true);
        }
        this.chaseToward(target, this.speed, now, d < C.circlePx ? this.side * (d < 130 ? 1.9 : 1.35) : this.side * 0.2);
        // Whichever way it goes, that is its side; round the kiwi it keeps an eye on it.
        this.setRotation(d < C.circlePx * 1.3 ? this.angleTo(target) : this.rotation - (this.side * Math.PI) / 2);
        return;
      case 'raise':
        this.halt();
        if (this.until - now > 130) {
          this.course = this.angleTo(target);
          this.left = d + C.dashPastPx;
          this.setRotation(this.course - (this.side * Math.PI) / 2.6);
        }
        if (now < this.until) return;
        this.showAlert(false);
        this.mode = 'dash';
        this.held = false;
        this.last = { x: this.x, y: this.y };
        this.setScale(1.1, 0.9);
        return;
      case 'dash':
        this.left -= this.distanceTo(this.last);
        this.last = { x: this.x, y: this.y };
        if (this.left > 0) return this.moveAt(this.course, C.dashSpeed, false);
        this.mode = 'rest';
        this.until = now + C.restMs * rest;
        this.setScale(1);
        return this.halt();
      case 'rest':
        this.halt();
        this.setRotation(this.angleTo(target));
        if (now >= this.until) this.next(now);
        return;
      case 'flipped':
        this.halt();
        if (now >= this.until) this.next(now);
    }
  }

  onHitObstacle(now: number, o?: { x: number; y: number }): void {
    if (this.mode === 'dash') return this.crack(now); // ran into a rock
    super.onHitObstacle(now, o);
  }

  private next(now: number): void {
    this.again = now + C.againMs * this.host.difficulty.rest;
    this.side *= -1;
    this.scuttle();
  }

  private scuttle(): void {
    this.mode = 'scuttle';
    this.setTexture('crab').setScale(1);
  }
}
