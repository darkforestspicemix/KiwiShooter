import type Phaser from 'phaser';
import { ENEMIES, LIZARD as L } from '../config/balance';
import { Enemy, type Errand, type Target } from './Enemy';

/** The Monitor Lizard: ambles, sprints, and sweeps its tail all round whoever is close. At home in the bog. */
export class Lizard extends Enemy {
  private mode: 'walk' | 'sprint' | 'aim' | 'tired' = 'walk';
  private until = 0;
  private again = 0;
  private side = 1;

  constructor(scene: Phaser.Scene) {
    super(scene, 'lizard', ENEMIES.lizard);
  }

  get native(): boolean {
    return true;
  }

  protected onSpawn(now: number): void {
    this.clearCircle();
    this.again = now + 800;
    this.walk(now);
  }

  protected onDeath(): void {
    this.clearCircle();
  }

  protected onKnocked(now: number): void {
    this.clearCircle();
    this.setScale(1);
    this.showAlert(false);
    if (this.mode === 'aim') this.again = now + L.againMs * 0.5;
    this.walk(now);
  }

  protected runErrand(errand: Errand, now: number): void {
    this.chaseToward(errand.to, this.speed * errand.speedMul, now);
  }

  protected think(target: Target, now: number): void {
    switch (this.mode) {
      case 'walk':
      case 'sprint': {
        if (now >= this.until) {
          if (this.mode === 'walk') {
            this.mode = 'sprint';
            this.until = now + L.sprintMs;
          } else this.walk(now);
        }
        if (this.distanceTo(target) < L.sweepRange && now >= this.again) return this.aim(target, now);
        const wind = Math.sin(now / 260 + this.side) * (this.mode === 'sprint' ? 0.35 : 0.2);
        return this.chaseToward(target, this.speed * (this.mode === 'sprint' ? L.sprintMul : 1), now, wind);
      }
      case 'aim':
        this.halt();
        if (now < this.until) return;
        this.clearCircle();
        this.showAlert(false);
        this.mode = 'tired';
        this.until = now + L.tiredMs * this.host.difficulty.rest;
        this.setScale(1.1, 0.9);
        this.host.playAt('whoosh', this.x, this.y);
        if (this.host.bossStomp(this.x, this.y, L.sweepRadius, L.sweepDamage, true)) this.host.shoveKiwi(this, L.sweepPushPx);
        return;
      case 'tired': {
        this.halt();
        const left = this.until - now;
        const spin = Math.max(0, left - (L.tiredMs * this.host.difficulty.rest - 260)) / 260;
        if (spin > 0) this.setRotation(this.rotation + 0.42 * this.side); // all the way round
        else this.setScale(1);
        if (left > 0) return;
        this.again = now + L.againMs * this.host.difficulty.rest;
        this.walk(now);
      }
    }
  }

  private aim(target: Target, now: number): void {
    this.mode = 'aim';
    this.side = Math.random() < 0.5 ? 1 : -1;
    this.halt();
    this.setRotation(this.angleTo(target) + this.side * 0.9); // turns side-on, tail back
    this.setScale(0.9, 1.1);
    this.until = now + L.sweepWarnMs * this.host.difficulty.warn;
    this.warnCircle(this.x, this.y, L.sweepRadius, now, this.until);
    this.showAlert(true);
  }

  private walk(now: number): void {
    this.mode = 'walk';
    const [a, b] = L.walkMs;
    this.until = now + a + Math.random() * (b - a);
  }
}
