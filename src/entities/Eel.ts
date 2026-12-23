import type Phaser from 'phaser';
import { EEL as E, ENEMIES } from '../config/balance';
import { Enemy, type Target } from './Enemy';

/** The Electric Eel: winds over the wet ground, dives into one puddle and out of another, and lets go of everything it has. */
export class Eel extends Enemy {
  private mode: 'slither' | 'charge' | 'spent' | 'toWater' | 'dip' | 'under' | 'surface' = 'slither';
  private until = 0;
  private again = 0;
  private diveAt = 0;
  private charged = false;
  private beat = 0;
  private at: Target & { r: number } = { x: 0, y: 0, r: 0 };
  private out: Target & { r: number } = { x: 0, y: 0, r: 0 };

  constructor(scene: Phaser.Scene) {
    super(scene, 'eel', ENEMIES.eel);
  }

  get native(): boolean {
    return true;
  }

  /** Lightning only charges it up. */
  get livewire(): boolean {
    return true;
  }

  shock(_ms: number, now: number): void {
    this.charged = true;
    this.again = Math.min(this.again, now + 200);
  }

  protected onSpawn(now: number): void {
    this.clearCircle();
    this.charged = false;
    this.beat = Math.random() * 1000;
    this.again = now + 900;
    this.diveAt = now + 1500 + Math.random() * 2500;
    this.slither();
  }

  protected onDeath(): void {
    this.clearCircle();
  }

  protected onKnocked(now: number): void {
    this.clearCircle();
    this.showAlert(false);
    if (this.mode === 'charge') this.again = now + E.againMs * 0.5;
    this.comeUp();
    this.slither();
  }

  retreat(now: number, ms: number): void {
    if (!this.active) return;
    this.clearCircle();
    this.comeUp();
    super.retreat(now, ms);
  }

  protected think(target: Target, now: number): void {
    switch (this.mode) {
      case 'slither': {
        const d = this.distanceTo(target);
        if (d < E.shockRange && now >= this.again) return this.charge(now);
        if (now >= this.diveAt && this.plan(target, now)) this.mode = 'toWater';
        return this.chaseToward(target, this.speed, now, this.wind(now));
      }
      case 'charge':
        this.halt();
        if (now < this.until) return;
        this.showAlert(false);
        this.discharge(this.at);
        this.mode = 'spent';
        this.until = now + E.spentMs * this.host.difficulty.rest;
        this.setTexture('eel');
        return;
      case 'spent':
        this.halt();
        if (now < this.until) return;
        this.again = now + E.againMs * this.host.difficulty.rest;
        return this.slither();
      case 'toWater':
        if (this.distanceTo(this.at) > 14 && now < this.until + 2600) return this.chaseToward(this.at, this.speed * 1.5, now, this.wind(now) * 0.5);
        this.mode = 'dip';
        this.until = now + E.dipMs;
        this.host.playAt('splash', this.x, this.y, 0.6);
        return;
      case 'dip':
        this.halt();
        this.setAlpha(Math.max(0.1, (this.until - now) / E.dipMs));
        if (now < this.until) return;
        this.mode = 'under';
        this.until = now + E.underMs;
        this.hide();
        (this.body as Phaser.Physics.Arcade.Body).checkCollision.none = true;
        return;
      case 'under':
        this.halt();
        if (now < this.until) return;
        this.setPosition(this.out.x, this.out.y);
        this.mode = 'surface';
        this.until = now + E.surfaceWarnMs * this.host.difficulty.warn;
        this.warnCircle(this.out.x, this.out.y, this.out.r, now, this.until);
        this.host.playAt('bubble', this.x, this.y, 0.7);
        return;
      case 'surface':
        this.halt();
        if (now < this.until) return;
        this.comeUp();
        this.setRotation(this.angleTo(target));
        this.discharge(this.out);
        this.mode = 'spent';
        this.until = now + E.spentMs * 0.8 * this.host.difficulty.rest;
        this.setTexture('eel');
    }
  }

  /** Is there a puddle here, and a better one by the kiwi? */
  private plan(target: Target, now: number): boolean {
    this.diveAt = now + 700;
    const d = (a: Target, b: Target) => Math.hypot(a.x - b.x, a.y - b.y);
    const all = this.host.puddles();
    const near = all.filter((p) => d(p, this) < E.dipPx).sort((a, b) => d(a, this) - d(b, this))[0];
    if (!near) return false;
    const far = all.filter((p) => p !== near).sort((a, b) => d(a, target) - d(b, target))[0];
    if (!far || d(far, target) > d(this, target) - 50) return false;
    this.at = near;
    this.out = far;
    this.until = now;
    this.diveAt = now + E.diveEveryMs;
    return true;
  }

  private charge(now: number): void {
    const pool = this.host.puddles().find((p) => Math.hypot(p.x - this.x, p.y - this.y) < p.r);
    const r = E.shockRadius * (this.charged ? E.chargedMul : 1);
    this.charged = false;
    // In a puddle, all of the water is live.
    this.at = pool ? { x: pool.x, y: pool.y, r: Math.max(pool.r + 12, r) } : { x: this.x, y: this.y, r };
    this.mode = 'charge';
    this.halt();
    this.until = now + E.shockWarnMs * this.host.difficulty.warn;
    this.setTexture('eel-charged');
    this.warnCircle(this.at.x, this.at.y, this.at.r, now, this.until);
    this.showAlert(true);
  }

  private discharge({ x, y, r }: Target & { r: number }): void {
    this.clearCircle();
    if (this.host.electrify(x, y, r, E.shockDamage)) this.host.numbKiwi(E.numbMul, E.numbMs);
  }

  private wind(now: number): number {
    return Math.sin(((now + this.beat) / E.windMs) * Math.PI) * E.wind;
  }

  private comeUp(): void {
    this.setAlpha(1);
    if (this.mode !== 'under' && this.mode !== 'surface') return;
    this.reveal();
    (this.body as Phaser.Physics.Arcade.Body).checkCollision.none = false;
  }

  private slither(): void {
    this.mode = 'slither';
    this.setTexture('eel').setScale(1);
  }
}
