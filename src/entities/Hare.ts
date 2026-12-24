import type Phaser from 'phaser';
import { ENEMIES, HARE as H } from '../config/balance';
import { Enemy, type Errand, type Target } from './Enemy';

const between = ([a, b]: readonly [number, number]) => a + Math.random() * (b - a);

/** The Snow Hare: never where you aim. Turns its back and kicks snow, then lies down flat and is gone. */
export class Hare extends Enemy {
  private mode: 'bound' | 'turn' | 'kicked' | 'lie' = 'bound';
  private until = 0;
  private again = 0;
  private zig = 1;
  private zigUntil = 0;
  private side = 1;
  private beat = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'hare', ENEMIES.hare);
  }

  protected onSpawn(now: number): void {
    this.side = Math.random() < 0.5 ? 1 : -1;
    this.beat = Math.random() * 1000;
    this.again = now + 700 + Math.random() * 1200;
    this.bound();
  }

  protected onKnocked(now: number): void {
    this.showAlert(false);
    if (this.mode === 'turn') this.again = now + 700;
    this.bound();
  }

  protected runErrand(errand: Errand, now: number): void {
    if (this.mode !== 'bound') this.bound();
    this.hop(now);
    super.runErrand(errand, now);
  }

  protected think(target: Target, now: number): void {
    const d = this.distanceTo(target);
    switch (this.mode) {
      case 'bound': {
        if (d < H.kickRange && now >= this.again) {
          this.mode = 'turn';
          this.until = now + H.turnMs * this.host.difficulty.warn;
          this.lift = 0;
          this.halt();
          this.setTexture('hare-kicking').setRotation(this.angleTo(target) + Math.PI);
          return this.showAlert(true);
        }
        this.hop(now);
        if (now >= this.zigUntil) {
          this.zig *= -1;
          this.zigUntil = now + between(H.zigMs);
        }
        // In to where it can kick from, round the kiwi, or out again.
        const way = d > H.farPx ? this.zig * H.zigzag : d < H.nearPx ? this.side * 2.3 : this.side * 1.5 + this.zig * 0.5;
        return this.chaseToward(target, this.speed, now, way);
      }
      case 'turn':
        this.halt();
        if (this.until - now > 140) this.setRotation(this.angleTo(target) + Math.PI);
        if (now < this.until) return;
        this.showAlert(false);
        this.kick();
        this.mode = 'kicked';
        this.until = now + H.kickRestMs * this.host.difficulty.rest;
        return;
      case 'kicked':
        this.halt();
        if (now < this.until) return;
        this.again = now + between(H.againMs) * this.host.difficulty.rest;
        this.side *= -1;
        if (Math.random() > H.lieChance) return this.bound();
        this.mode = 'lie';
        this.until = now + between(H.lieMs);
        this.setTexture('hare-lying').setScale(1).setAlpha(0.6);
        return;
      case 'lie':
        this.halt();
        if (now >= this.until || d < 90) this.bound();
    }
  }

  onHitObstacle(now: number, o?: { x: number; y: number }): void {
    super.onHitObstacle(now, o);
    this.side *= now >= this.zigUntil ? -1 : 1;
  }

  /** Found out: up and away. */
  takeHit(damage: number, now: number, fromAngle?: number): boolean {
    if (this.mode === 'lie') this.bound();
    return super.takeHit(damage, now, fromAngle);
  }

  private kick(): void {
    const at = this.rotation + Math.PI;
    this.setScale(1.1, 0.9);
    for (let i = 0; i < H.balls; i++) this.host.fireEnemyShot(this.x, this.y, at + ((i / (H.balls - 1) - 0.5) * H.arcDeg * Math.PI) / 180, H.ballSpeed, H.ballRange, H.ballDamage, 'snowball');
  }

  private hop(now: number): void {
    this.lift = Math.abs(Math.sin(((now + this.beat) / H.hopMs / 2) * Math.PI)) * 0.55;
  }

  private bound(): void {
    this.mode = 'bound';
    this.lift = 0;
    this.setTexture('hare').setScale(1).setAlpha(1);
  }
}
