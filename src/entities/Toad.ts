import type Phaser from 'phaser';
import { ENEMIES, TOAD as T } from '../config/balance';
import type { Errand, Target } from './Enemy';
import { Leaper } from './Leaper';

/** The Mud Toad: from a way off its tongue drags the kiwi in; from close by, the whole toad comes down on it. */
export class Toad extends Leaper {
  private mode: 'hop' | 'aim' | 'lick' | 'flop' | 'tired' = 'hop';
  private until = 0;
  private again = 0;
  private hitDone = false;
  private tip: Target = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene) {
    super(scene, 'toad', ENEMIES.toad);
  }

  get native(): boolean {
    return true;
  }

  protected onSpawn(now: number): void {
    this.clearCircle();
    this.again = now + 1000;
    this.resetLeap(now);
    this.hop();
  }

  protected onDeath(): void {
    this.clearCircle();
  }

  protected onKnocked(now: number): void {
    this.clearCircle();
    this.showAlert(false);
    if (this.mode !== 'hop') this.again = now + T.againMs * 0.5;
    this.land();
    this.resetLeap(now);
    this.hop();
  }

  protected runErrand(errand: Errand, now: number): void {
    if (this.leaping) return void this.flyOn(now);
    this.hopOn(errand.to, now, T.hopMs, this.speed * errand.speedMul * 1.8, [120, 200], 0.9);
  }

  protected think(target: Target, now: number): void {
    switch (this.mode) {
      case 'hop': {
        const sits = this.hopOn(target, now, T.hopMs, (T.hopPx * 1000 * (this.speed / this.stats.speed)) / T.hopMs, T.restMs, 0.9);
        const d = this.distanceTo(target);
        if (!sits || now < this.again || d > T.tongueRange) return;
        if (d < T.tongueMinPx || (d < 215 && Math.random() < 0.45)) return this.flop(target, now);
        this.mode = 'aim';
        this.until = now + T.aimMs * this.host.difficulty.warn;
        this.setTexture('toad-puffed').setScale(1.06);
        this.showAlert(true);
        return;
      }
      case 'aim':
        this.halt();
        if (this.until - now > 170) this.setRotation(this.angleTo(target)); // then it has made up its mind
        if (now < this.until) return;
        this.showAlert(false);
        this.mode = 'lick';
        this.hitDone = false;
        this.until = now + T.tongueMs * 2 + 60;
        this.tip = { x: this.x + Math.cos(this.rotation) * T.tongueRange, y: this.y + Math.sin(this.rotation) * T.tongueRange };
        this.setTexture('toad').setScale(1.1, 0.9);
        this.host.playAt('tongue', this.x, this.y);
        this.host.emitTongue(this, this.tip, T.tongueMs * 2 + 60);
        return;
      case 'lick':
        this.halt();
        if (!this.hitDone && this.until - now <= T.tongueMs + 60) {
          this.hitDone = true;
          if (this.host.hitAlong(this, this.tip, T.tongueWidth / 2, T.tongueDamage)) this.host.shoveKiwi(this, -Math.min(T.pullPx, Math.max(0, this.distanceTo(target) - 46)));
        }
        if (now < this.until) return;
        return this.rest(now, 0.7);
      case 'flop':
        if (!this.flyOn(now)) return;
        this.clearCircle();
        this.showAlert(false);
        this.host.playAt('flop', this.x, this.y);
        this.host.bossStomp(this.x, this.y, T.flopRadius, T.flopDamage, true);
        return this.rest(now, 1);
      case 'tired':
        this.halt();
        if (now < this.until) return;
        this.again = now + T.againMs * this.host.difficulty.rest;
        this.hop();
    }
  }

  private flop(target: Target, now: number): void {
    const to = this.host.clearAt(target.x, target.y) ? { x: target.x, y: target.y } : { x: (this.x + target.x) / 2, y: (this.y + target.y) / 2 };
    if (!this.host.clearAt(to.x, to.y)) return;
    const ms = T.flopWarnMs * this.host.difficulty.warn;
    this.mode = 'flop';
    this.showAlert(true);
    this.leapTo(to, ms, 4.2, now);
    this.warnCircle(to.x, to.y, T.flopRadius, now, now + ms);
  }

  private rest(now: number, mul: number): void {
    this.mode = 'tired';
    this.until = now + T.tiredMs * mul * this.host.difficulty.rest;
    this.setTexture('toad').setScale(0.92, 1.12); // flat out
  }

  private hop(): void {
    this.mode = 'hop';
    this.setTexture('toad').setScale(1);
  }
}
