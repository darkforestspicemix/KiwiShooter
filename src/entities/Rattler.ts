import type Phaser from 'phaser';
import { ENEMIES, RATTLER as R } from '../config/balance';
import { Enemy, type Errand, type Target } from './Enemy';

/** The Rattlesnake: winds its way in, coils up with a rattle, strikes in a straight line, and lies there stretched out. */
export class Rattler extends Enemy {
  private mode: 'slither' | 'coil' | 'strike' | 'tired' = 'slither';
  private until = 0;
  private again = 0;
  private course = 0;
  private goal = 0;
  private from: Target = { x: 0, y: 0 };
  private beat = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'rattler', ENEMIES.rattler);
  }

  get native(): boolean {
    return true;
  }

  get contactDamage(): number {
    return this.mode === 'strike' ? R.strikeDamage : this.stats.contactDamage;
  }

  protected onSpawn(now: number): void {
    this.uncoil();
    this.again = now + 700;
    this.beat = Math.random() * 1000;
  }

  protected onDeath(): void {
    this.uncoil();
  }

  protected onKnocked(now: number): void {
    if (this.mode === 'coil') this.again = now + R.againMs * 0.5;
    this.uncoil();
    this.showAlert(false);
  }

  protected runErrand(errand: Errand, now: number): void {
    this.chaseToward(errand.to, this.speed * errand.speedMul, now, this.wind(now));
  }

  protected think(target: Target, now: number): void {
    switch (this.mode) {
      case 'slither':
        if (this.distanceTo(target) < R.coilRange && now >= this.again) return this.coil(now);
        return this.chaseToward(target, this.speed, now, this.wind(now));
      case 'coil': {
        this.halt();
        const left = this.until - now;
        // Follows the kiwi with its head, then settles on a line: that is the moment to step off it.
        if (left > R.coilMs * 0.45) {
          this.course = this.angleTo(target);
          this.goal = Math.min(R.strikeMaxPx, this.distanceTo(target) + R.strikePastPx);
        }
        this.setRotation(this.course);
        if (left > 0) return;
        this.showAlert(false);
        this.setTexture('rattler');
        this.setScale(1.1, 0.9);
        this.mode = 'strike';
        this.from = { x: this.x, y: this.y };
        this.until = now + R.strikeCapMs;
        this.host.playAt('snakeStrike', this.x, this.y);
        return;
      }
      case 'strike':
        if (now < this.until && this.distanceTo(this.from) < this.goal) return this.moveAt(this.course, R.strikeSpeed);
        return this.rest(now);
      case 'tired':
        this.halt();
        if (now < this.until) return;
        this.again = now + R.againMs * this.host.difficulty.rest;
        this.uncoil();
    }
  }

  onHitObstacle(now: number): void {
    if (this.mode !== 'strike') return super.onHitObstacle(now);
    this.rest(now);
    this.daze(R.tiredMs, now);
  }

  private wind(now: number): number {
    return Math.sin(((now + this.beat) / R.slitherMs) * Math.PI) * R.slither;
  }

  private coil(now: number): void {
    this.mode = 'coil';
    this.until = now + R.coilMs * this.host.difficulty.warn;
    this.halt();
    this.setTexture('rattler-coiled');
    this.showAlert(true);
  }

  private rest(now: number): void {
    this.halt();
    this.setScale(1);
    this.mode = 'tired';
    this.until = now + R.tiredMs * this.host.difficulty.rest;
  }

  private uncoil(): void {
    this.mode = 'slither';
    this.setTexture('rattler');
    this.setScale(1);
  }
}
