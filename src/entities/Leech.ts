import type Phaser from 'phaser';
import { ENEMIES, KIWI, LEECH as L } from '../config/balance';
import { Enemy, type Errand, type Target } from './Enemy';

/** Comes out of the bog in packs, inches up to the kiwi and hangs on. A dodge flings it off. */
export class Leech extends Enemy {
  private mode: 'rise' | 'crawl' | 'grip' = 'crawl';
  private until = 0;
  private again = 0;
  private beat = 0;
  /** Where on the kiwi it sits. */
  private spot = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'leech', ENEMIES.leech);
  }

  get native(): boolean {
    return true;
  }

  get gripping(): boolean {
    return this.active && this.mode === 'grip';
  }

  protected onSpawn(): void {
    this.setTexture('leech');
    this.mode = 'crawl';
    this.again = 0;
    this.beat = Math.random() * L.inchMs;
  }

  protected onKnocked(now: number): void {
    if (this.mode === 'grip') this.letGo(now);
    this.mode = 'crawl';
    this.setScale(1);
  }

  /** Starts in the bog instead, and climbs out. */
  surfaceAt(x: number, y: number, now: number): void {
    (this.body as Phaser.Physics.Arcade.Body).reset(x, y);
    this.mode = 'rise';
    this.until = now + L.emergeMs * (0.8 + Math.random() * 0.6);
    this.setScale(0.3);
  }

  protected runErrand(errand: Errand, now: number): void {
    if (this.mode === 'grip') this.letGo(now);
    this.inch(errand.to, now, this.speed * errand.speedMul);
  }

  protected think(target: Target, now: number): void {
    if (this.mode === 'rise') {
      this.halt();
      const left = Math.max(0, this.until - now) / L.emergeMs;
      this.setScale(Math.max(0.3, 1 - left * 0.7));
      this.setRotation(this.angleTo(target));
      if (left > 0) return;
      this.setScale(1);
      this.mode = 'crawl';
    }
    if (this.mode === 'grip') return this.hangOn(target, now);
    if (!this.lured && now >= this.again && this.distanceTo(target) < KIWI.radius + this.stats.radius && this.host.grips() < L.maxGrips && !this.host.kiwiDodging()) {
      this.mode = 'grip';
      this.until = now + L.gripMs;
      this.spot = Math.atan2(this.y - target.y, this.x - target.x);
      this.setDepth(11);
      this.setTexture('leech-gripping');
      this.host.playAt('squelch', this.x, this.y);
      return;
    }
    this.inch(target, now, this.speed);
  }

  private hangOn(target: Target, now: number): void {
    this.halt();
    if (this.host.kiwiDodging()) {
      const a = this.spot + (Math.random() - 0.5);
      this.letGo(now);
      this.launch({ x: this.x + Math.cos(a) * L.shakenPx, y: this.y + Math.sin(a) * L.shakenPx }, 380, L.shakenMs, now);
      return;
    }
    if (now >= this.until || this.lured) return this.letGo(now);
    const r = KIWI.radius * 0.9;
    this.setPosition(target.x + Math.cos(this.spot) * r, target.y + Math.sin(this.spot) * r);
    this.setRotation(this.spot + Math.PI);
    this.setScale(1 + 0.12 * Math.sin(now / 90)); // drinks
  }

  private letGo(now: number): void {
    this.mode = 'crawl';
    this.again = now + L.againMs;
    this.setDepth(8);
    this.setTexture('leech');
    this.setScale(1);
  }

  /** Stretch, pull up, stretch, pull up. */
  private inch(to: Target, now: number, speed: number): void {
    const k = ((now + this.beat) % L.inchMs) / L.inchMs;
    const push = Math.max(0, Math.sin(k * Math.PI * 2));
    this.chaseToward(to, speed * (0.25 + 2.3 * push * push), now, Math.sin((now + this.beat) / 700) * 0.25);
    this.setScale(1 + push * 0.16, 1 - push * 0.14);
  }
}
