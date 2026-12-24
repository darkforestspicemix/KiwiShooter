import type Phaser from 'phaser';
import { ENEMIES, TAHR as T } from '../config/balance';
import { Enemy, type Target } from './Enemy';

/** The Tahr: butts a ball of snow at the kiwi, and it grows all the way. From close by, it butts the kiwi. */
export class Tahr extends Enemy {
  private mode: 'walk' | 'paw' | 'rear' | 'butt' | 'rest' = 'walk';
  private until = 0;
  private again = 0;
  private from: Target = { x: 0, y: 0 };
  private hitDone = false;
  private side = 1;

  constructor(scene: Phaser.Scene) {
    super(scene, 'tahr', ENEMIES.tahr);
  }

  get contactDamage(): number {
    return this.mode === 'butt' ? (this.hitDone ? 0 : T.buttDamage) : super.contactDamage;
  }

  protected onSpawn(now: number): void {
    this.side = Math.random() < 0.5 ? 1 : -1;
    this.again = now + 900 + Math.random() * 700;
    this.walk();
  }

  protected onKnocked(now: number): void {
    this.showAlert(false);
    if (this.mode !== 'walk') this.again = now + T.againMs * 0.5;
    this.walk();
  }

  onTouch(): void {
    if (this.mode !== 'butt' || this.hitDone) return;
    this.hitDone = true;
    this.host.shoveKiwi(this, T.buttShove);
  }

  protected think(target: Target, now: number): void {
    const d = this.distanceTo(target);
    const { warn, rest } = this.host.difficulty;
    switch (this.mode) {
      case 'walk':
        if (now >= this.again) {
          if (d < T.hornRange) return this.wind('rear', T.rearMs * warn, now);
          if (d < T.ballRange && d > T.ballMinPx) return this.wind('paw', T.pawMs * warn, now);
        }
        // Not too close while it waits: it likes a run-up.
        return this.chaseToward(target, this.speed, now, d < 230 ? this.side * 1.4 : 0);
      case 'paw':
      case 'rear':
        this.halt();
        if (this.until - now > 190) this.setRotation(this.angleTo(target));
        if (now < this.until) return;
        this.showAlert(false);
        if (this.mode === 'paw') {
          this.host.rollBall({ x: this.x + Math.cos(this.rotation) * 30, y: this.y + Math.sin(this.rotation) * 30 }, this.rotation);
          this.setScale(1.1, 0.9);
          return this.rest(now, T.restMs * rest);
        }
        this.mode = 'butt';
        this.hitDone = false;
        this.from = { x: this.x, y: this.y };
        this.until = now + 600;
        this.setScale(1.1, 0.9);
        return;
      case 'butt':
        if (this.distanceTo(this.from) < T.buttPx && now < this.until) return this.moveAt(this.rotation, T.buttSpeed);
        this.setScale(1);
        return this.rest(now, T.restMs * 1.2 * rest);
      case 'rest':
        this.halt();
        if (this.until - now < T.restMs * 0.7) this.setScale(1);
        if (now < this.until) return;
        this.side *= -1;
        this.again = now + T.againMs * rest;
        this.walk();
    }
  }

  private wind(mode: 'paw' | 'rear', ms: number, now: number): void {
    this.mode = mode;
    this.until = now + ms;
    if (mode === 'paw') this.setScale(0.88, 1.12);
    else this.setScale(1.14);
    this.halt();
    this.showAlert(true);
  }

  private rest(now: number, ms: number): void {
    this.mode = 'rest';
    this.until = now + ms;
    this.halt();
  }

  private walk(): void {
    this.mode = 'walk';
    this.setScale(1);
  }
}
