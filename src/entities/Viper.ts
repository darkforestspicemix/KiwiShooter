import Phaser from 'phaser';
import { ENEMIES, VIPER as V } from '../config/balance';
import { Enemy, type Errand, type Target } from './Enemy';

/** The Sand Viper: a bump in the sand until it bursts out from under you; sidewinds about for a while, then digs in again. */
export class Viper extends Enemy {
  private mode: 'under' | 'warn' | 'settle' | 'out' | 'dig' = 'under';
  private until = 0;
  private side = 1;
  private flipAt = 0;
  private bump?: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene) {
    super(scene, 'viper', ENEMIES.viper);
  }

  get native(): boolean {
    return true;
  }

  protected onSpawn(now: number): void {
    this.goUnder(now);
  }

  protected onDeath(): void {
    this.tidy();
  }

  protected onKnocked(now: number): void {
    if (this.mode === 'dig') this.comeOut(now, 0);
  }

  /** Sand blown off it, or a loud noise: out it comes, on its back. */
  startle(now: number): boolean {
    if (this.leaving || (this.mode !== 'under' && this.mode !== 'warn')) return false;
    this.comeOut(now, 0);
    this.daze(V.dazedMs, now);
    return true;
  }

  retreat(now: number, ms: number): void {
    if (!this.active) return;
    const below = this.untargetable;
    this.tidy();
    if (below) this.disableBody(true, true); // it never came up
    else super.retreat(now, ms);
  }

  protected runErrand(errand: Errand, now: number): void {
    if (this.mode === 'under' || this.mode === 'warn') this.comeOut(now, 0);
    super.runErrand(errand, now);
  }

  protected think(target: Target, now: number): void {
    switch (this.mode) {
      case 'under': {
        const d = this.distanceTo(target);
        if (d > 10) this.moveAt(this.angleTo(target), V.digSpeed * this.host.difficulty.speed * Math.min(1, 0.4 + d / 90));
        else this.halt();
        this.bump?.setPosition(this.x, this.y).setRotation(this.rotation + Math.sin(now / 70) * 0.12);
        if ((d > V.nearPx && now < this.until) || !this.host.clearAt(this.x, this.y)) return;
        this.halt();
        this.mode = 'warn';
        this.until = now + V.warnMs * this.host.difficulty.warn;
        this.warnCircle(this.x, this.y, V.radius, now, this.until);
        this.host.playAt('burrow', this.x, this.y, 0.6);
        return;
      }
      case 'warn':
        this.halt();
        this.bump?.setScale(1 + 0.1 * Math.sin(now / 30));
        if (now < this.until) return;
        this.comeOut(now, V.settleMs);
        this.setRotation(this.angleTo(target));
        this.host.playAt('sandBurst', this.x, this.y);
        this.host.bossStomp(this.x, this.y, V.radius, V.damage, true);
        return;
      case 'settle':
        this.halt();
        this.setScale(1.12);
        if (now < this.until) return;
        this.setScale(1);
        this.mode = 'out';
        this.until = now + Phaser.Math.Between(...V.groundMs);
        return;
      case 'out': {
        if (now >= this.until && this.host.clearAt(this.x, this.y)) {
          this.mode = 'dig';
          this.until = now + V.digWarnMs;
          return;
        }
        if (now >= this.flipAt) {
          this.side *= -1;
          this.flipAt = now + V.sidewindMs * (0.7 + Math.random() * 0.6);
        }
        this.chaseToward(target, this.speed, now, this.distanceTo(target) > 60 ? this.side * V.sidewind : 0);
        this.setRotation(this.angleTo(target)); // it travels sideways, eyes on you
        return;
      }
      case 'dig':
        this.halt();
        this.setScale(1.1, 0.8);
        if (now >= this.until) this.goUnder(now);
    }
  }

  private goUnder(now: number): void {
    this.tidy();
    this.mode = 'under';
    this.until = now + V.trackMs;
    this.setScale(1);
    this.hide();
    this.passThrough(true);
    this.bump = this.scene.add.image(this.x, this.y, 'sand-bump').setDepth(6);
  }

  private comeOut(now: number, settleMs: number): void {
    this.tidy();
    this.setScale(1);
    this.reveal();
    this.passThrough(false);
    this.mode = settleMs ? 'settle' : 'out';
    this.until = now + (settleMs || Phaser.Math.Between(...V.groundMs));
    this.flipAt = 0;
  }

  private passThrough(on: boolean): void {
    (this.body as Phaser.Physics.Arcade.Body).checkCollision.none = on;
  }

  private tidy(): void {
    this.clearCircle();
    this.bump?.destroy();
    this.bump = undefined;
  }
}
