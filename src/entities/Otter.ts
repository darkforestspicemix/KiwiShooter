import type Phaser from 'phaser';
import { ENEMIES, OTTER as O, WORLD } from '../config/balance';
import { Enemy, type Target } from './Enemy';

/** The Giant Otter: slides past on its belly, off trees and rocks if need be, stands up and throws a stone. Finds it all very funny. */
export class Otter extends Enemy {
  private mode: 'run' | 'aim' | 'slide' | 'up' | 'rest' = 'run';
  private until = 0;
  private again = 0;
  private course = 0;
  private left = 0;
  private bounces = 0;
  private last: Target = { x: 0, y: 0 };
  private bumpedAt = 0;
  private side = 1;

  constructor(scene: Phaser.Scene) {
    super(scene, 'otter', ENEMIES.otter);
  }

  get native(): boolean {
    return true;
  }

  get contactDamage(): number {
    return this.mode === 'slide' ? O.slideDamage : super.contactDamage;
  }

  protected onSpawn(now: number): void {
    this.side = Math.random() < 0.5 ? 1 : -1;
    this.again = now + 500 + Math.random() * 900;
    this.run();
  }

  protected onKnocked(now: number): void {
    this.showAlert(false);
    if (this.mode !== 'run') this.again = now + 900;
    this.run();
  }

  protected think(target: Target, now: number): void {
    switch (this.mode) {
      case 'run': {
        const d = this.distanceTo(target);
        if (d < O.slideRange && now >= this.again) {
          this.mode = 'aim';
          this.until = now + O.aimMs * this.host.difficulty.warn;
          this.setScale(0.9, 1.1);
          this.showAlert(true);
          return this.halt();
        }
        // Bounds along in curves, and round the kiwi while it waits for its turn.
        return this.chaseToward(target, this.speed, now, d < 200 ? this.side * 1.35 : Math.sin(now / 300) * 0.4);
      }
      case 'aim':
        this.halt();
        if (this.until - now > 120) {
          this.course = this.angleTo(target);
          this.left = Math.min(O.slideMaxPx, this.distanceTo(target) + O.slidePastPx);
          this.setRotation(this.course);
        }
        if (now < this.until) return;
        this.showAlert(false);
        this.mode = 'slide';
        this.bounces = O.bounces;
        this.last = { x: this.x, y: this.y };
        this.setTexture('otter-sliding').setScale(1);
        this.host.playAt('slide', this.x, this.y);
        return;
      case 'slide': {
        const went = this.distanceTo(this.last);
        this.last = { x: this.x, y: this.y };
        this.left -= went;
        const m = this.stats.radius + 3;
        if ((this.x <= m && Math.cos(this.course) < 0) || (this.x >= WORLD.width - m && Math.cos(this.course) > 0)) this.bounce(Math.PI - this.course, now);
        else if ((this.y <= m && Math.sin(this.course) < 0) || (this.y >= WORLD.height - m && Math.sin(this.course) > 0)) this.bounce(-this.course, now);
        if (this.left > 0 && this.bounces >= 0) return this.moveAt(this.course, O.slideSpeed * Math.min(1, 0.45 + this.left / 220));
        this.halt();
        this.mode = 'up';
        this.until = now + O.upMs * this.host.difficulty.warn;
        this.setTexture('otter').setScale(1.12);
        return;
      }
      case 'up':
        this.halt();
        this.setRotation(this.angleTo(target));
        if (now < this.until) return;
        this.host.fireEnemyShot(this.x, this.y, this.rotation, O.stoneSpeed, O.stoneRange, O.stoneDamage);
        this.mode = 'rest';
        this.setScale(1);
        this.until = now + O.restMs * this.host.difficulty.rest;
        return;
      case 'rest':
        this.halt();
        this.setRotation(this.angleTo(target));
        if (now < this.until) return;
        this.side *= -1;
        const [a, b] = O.againMs;
        this.again = now + (a + Math.random() * (b - a)) * this.host.difficulty.rest;
        this.run();
    }
  }

  onHitObstacle(now: number, o?: { x: number; y: number }): void {
    if (this.mode !== 'slide' || !o) return super.onHitObstacle(now, o);
    if (now - this.bumpedAt < 120) return;
    // Off it, as a disc would be.
    const n = Math.atan2(this.y - o.y, this.x - o.x);
    this.bounce(2 * n - this.course + Math.PI, now);
  }

  private bounce(to: number, now: number): void {
    this.bumpedAt = now;
    this.course = to;
    this.bounces--;
    this.setRotation(to);
    this.host.playAt('boing', this.x, this.y, 0.4);
  }

  private run(): void {
    this.mode = 'run';
    this.setTexture('otter').setScale(1);
  }
}
