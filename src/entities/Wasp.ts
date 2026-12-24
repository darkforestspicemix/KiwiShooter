import type Phaser from 'phaser';
import { ENEMIES, WASP as W } from '../config/balance';
import { Enemy, type Errand, type Target } from './Enemy';

/** A Wasp: round and round with the swarm, over trees and all, then down, sting first, and up again. */
export class Wasp extends Enemy {
  private mode: 'orbit' | 'aim' | 'dive' = 'orbit';
  private until = 0;
  private again = 0;
  private side = 1;
  private far = 180;
  private course = 0;
  private left = 0;
  private last: Target = { x: 0, y: 0 };
  private beat = 0;
  private stung = false;

  constructor(scene: Phaser.Scene) {
    super(scene, 'wasp', ENEMIES.wasp);
  }

  get flies(): boolean {
    return true;
  }

  get contactDamage(): number {
    return this.mode === 'dive' && !this.stung ? W.diveDamage : 0;
  }

  onTouch(): void {
    this.stung = true;
    this.host.playAt('sting', this.x, this.y);
  }

  protected onSpawn(now: number): void {
    this.side = Math.random() < 0.5 ? 1 : -1;
    this.beat = Math.random() * 5000;
    this.far = W.orbitPx[0] + Math.random() * (W.orbitPx[1] - W.orbitPx[0]);
    this.orbit(now, 0.4);
  }

  protected onKnocked(now: number): void {
    this.showAlert(false);
    this.orbit(now, 0.5);
  }

  protected runErrand(errand: Errand, now: number): void {
    this.hover(now, 1.15);
    super.runErrand(errand, now);
  }

  protected think(target: Target, now: number): void {
    const d = this.distanceTo(target);
    switch (this.mode) {
      case 'orbit': {
        this.hover(now, 1.15);
        if (d < W.diveRange && now >= this.again) {
          this.mode = 'aim';
          this.until = now + W.aimMs * this.host.difficulty.warn;
          this.halt();
          this.setScale(0.88, 1.12);
          return this.showAlert(true);
        }
        // Onto its ring, then along it, never quite straight.
        const off = Math.max(-1, Math.min(1, (d - this.far) / 90));
        const a = this.angleTo(target) + this.side * (Math.PI / 2) * (1 - off * 0.95) + Math.sin((now + this.beat) / 170) * 0.35;
        this.moveAt(a, this.speed);
        if (d < this.far * 1.5) this.setRotation(this.angleTo(target));
        return;
      }
      case 'aim':
        this.hover(now, 1.35);
        this.halt();
        if (this.until - now > 110) {
          const to = this.aheadOf(target, (d / W.diveSpeed) * 0.5);
          this.course = this.angleTo(to);
          this.left = d + W.divePastPx;
          this.setRotation(this.course);
        }
        if (now < this.until) return;
        this.showAlert(false);
        this.mode = 'dive';
        this.stung = false;
        this.last = { x: this.x, y: this.y };
        this.setScale(1.1, 0.9);
        this.host.playAt('buzz', this.x, this.y);
        return;
      case 'dive':
        this.left -= this.distanceTo(this.last);
        this.last = { x: this.x, y: this.y };
        this.lift = Math.max(0.35, this.lift - 0.09);
        if (this.left > 0) return this.moveAt(this.course, W.diveSpeed);
        this.side *= -1;
        this.orbit(now, this.host.difficulty.rest);
    }
  }

  onHitObstacle(): void {} // over it

  private hover(now: number, high: number): void {
    const to = high + 0.18 * Math.sin((now + this.beat) / 210);
    this.lift += (to - this.lift) * 0.08;
  }

  private orbit(now: number, mul: number): void {
    const [a, b] = W.againMs;
    this.mode = 'orbit';
    this.again = now + (a + Math.random() * (b - a)) * mul;
    this.setScale(1);
  }
}
