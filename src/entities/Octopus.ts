import type Phaser from 'phaser';
import { ENEMIES, OCTOPUS as O } from '../config/balance';
import { Enemy, type Errand, type Target } from './Enemy';

/** The Octopus: takes on the colour of the sand, shows itself to throw ink, and shoots off backwards when it gets hurt. */
export class Octopus extends Enemy {
  private mode: 'sneak' | 'aim' | 'rest' | 'jet' = 'sneak';
  private until = 0;
  private again = 0;
  private side = 1;
  private course = 0;
  private jetted = false;
  private to: Target = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene) {
    super(scene, 'octopus', ENEMIES.octopus);
  }

  get swims(): number {
    return O.swimMul;
  }

  protected onSpawn(now: number): void {
    this.clearCircle();
    this.side = Math.random() < 0.5 ? 1 : -1;
    this.jetted = false;
    this.again = now + 900;
    this.mode = 'sneak';
    this.show();
  }

  protected onDeath(): void {
    this.clearCircle();
  }

  protected onKnocked(now: number): void {
    if (this.mode === 'jet') return;
    this.clearCircle();
    this.showAlert(false);
    if (this.mode === 'aim') this.again = now + 900;
    this.mode = 'sneak';
    this.show();
  }

  retreat(now: number, ms: number): void {
    this.clearCircle();
    this.show();
    super.retreat(now, ms);
  }

  protected runErrand(errand: Errand, now: number): void {
    this.show();
    super.runErrand(errand, now);
  }

  /** It hurts: off, behind a cloud of ink. */
  takeHit(damage: number, now: number, fromAngle?: number): boolean {
    const died = super.takeHit(damage, now, fromAngle);
    if (died || this.leaving || this.untargetable) return died;
    if (!this.jetted && this.health.fraction < O.jetBelow) {
      this.clearCircle();
      this.showAlert(false);
      this.jetted = true;
      this.mode = 'jet';
      this.until = now + O.jetMs;
      this.course = this.rotation + Math.PI;
      this.host.inkPool(this.x, this.y, O.inkRadius * 0.85, O.puddleMs * 0.8);
      this.host.playAt('squirt', this.x, this.y);
      this.setTexture('octopus-jetting').setScale(1).setAlpha(1);
    } else if (this.mode === 'sneak') this.show();
    return died;
  }

  protected think(target: Target, now: number): void {
    const { warn, rest } = this.host.difficulty;
    const d = this.distanceTo(target);
    switch (this.mode) {
      case 'sneak':
        if (d < O.inkRange && now >= this.again) {
          this.mode = 'aim';
          this.until = now + O.aimMs * warn;
          this.show();
          this.setScale(1.1);
          return this.showAlert(true);
        }
        if (now >= this.again - 700 && this.texture.key === 'octopus') this.setTexture('octopus-hidden').setAlpha(0.55);
        return this.chaseToward(target, this.speed, now, d < 250 ? this.side * 1.6 : Math.sin(now / 420) * 0.35);
      case 'aim':
        this.halt();
        this.setRotation(this.angleTo(target));
        if (now < this.until) return;
        this.showAlert(false);
        this.to = this.aheadOf(target, (O.inkMs / 1000) * O.lead);
        this.host.throwInk(this, this.to, O.inkMs);
        this.warnCircle(this.to.x, this.to.y, O.inkRadius, now, now + O.inkMs);
        this.mode = 'rest';
        this.until = now + O.restMs * rest;
        this.setScale(1);
        return;
      case 'rest':
        this.halt();
        if (now < this.until) return;
        this.clearCircle();
        this.side *= -1;
        this.again = now + O.againMs * rest;
        this.mode = 'sneak';
        return;
      case 'jet':
        this.moveAt(this.course, O.jetSpeed * Math.max(0.3, (this.until - now) / O.jetMs), false);
        if (now < this.until) return;
        this.again = now + O.againMs * rest;
        this.mode = 'sneak';
        this.setTexture('octopus-hidden').setAlpha(0.55);
    }
  }

  private show(): void {
    this.setTexture('octopus').setScale(1).setAlpha(1);
  }
}
