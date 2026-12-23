import Phaser from 'phaser';
import { WORLD } from '../config/balance';
import { Enemy, type Target } from './Enemy';

/** Frogs and toads: they get about in hops, and now and then take a leap over everything, out of reach until they land. */
export abstract class Leaper extends Enemy {
  private leap: { from: Target; to: Target; start: number; ms: number; high: number } | null = null;
  private hopUntil = 0;
  private sitUntil = 0;
  private hopFrom = 0;
  private course = 0;

  protected get leaping(): boolean {
    return !!this.leap;
  }

  protected resetLeap(now: number): void {
    this.leap = null;
    this.lift = 0;
    this.hopUntil = 0;
    this.sitUntil = now + Math.random() * 300;
  }

  /** Up and over, down at `to`. */
  protected leapTo(to: Target, ms: number, high: number, now: number): void {
    const m = this.stats.radius + 8;
    this.leap = { from: { x: this.x, y: this.y }, to: { x: Phaser.Math.Clamp(to.x, m, WORLD.width - m), y: Phaser.Math.Clamp(to.y, m, WORLD.height - m) }, start: now, ms, high };
    this.halt();
    this.setRotation(this.angleTo(to));
    this.untargetable = true;
    (this.body as Phaser.Physics.Arcade.Body).checkCollision.none = true;
  }

  /** Moves it through the air. True on the frame it lands. */
  protected flyOn(now: number): boolean {
    const l = this.leap!;
    const t = Math.min(1, (now - l.start) / l.ms);
    const up = 4 * t * (1 - t);
    this.halt();
    this.setPosition(l.from.x + (l.to.x - l.from.x) * t, l.from.y + (l.to.y - l.from.y) * t);
    this.lift = up * l.high;
    this.setScale(1 + up * 0.3);
    if (t < 1) return false;
    this.land();
    return true;
  }

  /** Ends a leap wherever it is. */
  protected land(): void {
    this.lift = 0;
    this.setScale(1);
    if (!this.leap) return;
    this.leap = null;
    this.untargetable = this.leaving;
    (this.body as Phaser.Physics.Arcade.Body).checkCollision.none = false;
  }

  /** One hop after another toward `to`, with a short sit between. True while it sits. */
  protected hopOn(to: Target, now: number, hopMs: number, speed: number, sit: readonly [number, number], high: number, wander = 0.25): boolean {
    if (now < this.hopUntil) {
      this.lift = Math.sin(((now - this.hopFrom) / hopMs) * Math.PI) * high;
      this.moveAt(this.course, speed);
      return false;
    }
    if (this.hopUntil) {
      this.hopUntil = 0;
      this.sitUntil = now + sit[0] + Math.random() * (sit[1] - sit[0]);
      this.lift = 0;
    }
    this.halt();
    this.setRotation(this.angleTo(to));
    if (now < this.sitUntil) return true;
    // Hopping straight uses the usual way round trees.
    this.chaseToward(to, speed, now, (Math.random() * 2 - 1) * wander);
    this.course = this.rotation;
    this.hopFrom = now;
    this.hopUntil = now + hopMs;
    return false;
  }

  onHitObstacle(now: number, o?: { x: number; y: number }): void {
    super.onHitObstacle(now, o);
    this.hopUntil = Math.min(this.hopUntil, now + 60);
  }
}
