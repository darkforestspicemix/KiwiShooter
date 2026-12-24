import type Phaser from 'phaser';
import { ENEMIES, WEASEL as W } from '../config/balance';
import { Enemy, type Errand, type Target } from './Enemy';

/** The Weasel: its war dance is not a joke, it is the wind-up. Rolls out of the way of shots, and into the leaves when hurt. */
export class Weasel extends Enemy {
  private mode: 'run' | 'dance' | 'bite' | 'rest' | 'roll' | 'toPile' = 'run';
  private until = 0;
  private again = 0;
  private dodgeAt = 0;
  private bitesLeft = 0;
  private hopping = false;
  private bitten = false;
  private course = 0;
  private side = 1;
  private beat = 0;
  private hid = false;
  private pile: Target | null = null;

  constructor(scene: Phaser.Scene) {
    super(scene, 'weasel', ENEMIES.weasel);
  }

  get contactDamage(): number {
    if (this.mode === 'bite') return this.hopping && !this.bitten ? W.biteDamage : 0;
    return this.mode === 'run' ? super.contactDamage : 0;
  }

  onTouch(): void {
    this.bitten = true;
  }

  protected onSpawn(now: number): void {
    this.side = Math.random() < 0.5 ? 1 : -1;
    this.beat = Math.random() * 3000;
    this.again = now + 400 + Math.random() * 900;
    this.dodgeAt = now + 600;
    this.hid = false;
    this.run();
  }

  protected onKnocked(now: number): void {
    this.showAlert(false);
    if (this.mode !== 'run') this.again = now + 700;
    this.run();
  }

  protected runErrand(errand: Errand, now: number): void {
    if (this.dodge(now)) return;
    if (this.mode !== 'run') this.run();
    super.runErrand(errand, now);
  }

  protected think(target: Target, now: number): void {
    if (this.dodge(now)) return;
    const d = this.distanceTo(target);
    const { warn, rest } = this.host.difficulty;
    if (!this.hid && this.mode === 'run' && this.health.fraction < W.hideBelow) {
      this.hid = true;
      this.pile = this.host.pileNear(this, W.hidePx);
      if (this.pile) {
        this.mode = 'toPile';
        this.until = now + 3200;
      }
    }
    switch (this.mode) {
      case 'run':
        if (d < W.danceRange && now >= this.again) {
          this.mode = 'dance';
          this.until = now + W.danceMs * warn;
          this.setTexture('weasel-dancing').setScale(1);
          return this.showAlert(true);
        }
        return this.chaseToward(target, this.speed, now, d < 170 ? this.side * 1.7 : Math.sin((now + this.beat) / 230) * 0.6);
      case 'dance': {
        // This way, that way, anywhere: it means nothing.
        const t = now + this.beat;
        this.lift = Math.abs(Math.sin(t / 95)) * 0.6;
        this.moveAt(Math.sin(t / 130) * 3, W.danceSpeed, false);
        this.setRotation(this.angleTo(target) + Math.sin(t / 110) * 0.8);
        if (now < this.until) return;
        this.showAlert(false);
        this.mode = 'bite';
        this.bitesLeft = W.bites;
        this.hopping = false;
        this.until = now;
        this.setTexture('weasel');
        return;
      }
      case 'bite':
        if (now >= this.until) {
          this.hopping = !this.hopping;
          if (this.hopping) {
            if (!this.bitesLeft--) {
              this.hopping = false;
              this.mode = 'rest';
              this.until = now + W.restMs * rest;
              this.setScale(0.92, 1.12); // out of breath
              return this.halt();
            }
            this.bitten = false;
            this.course = this.angleTo(target);
            this.until = now + W.biteMs;
            this.setScale(1.1, 0.9);
            this.host.playAt('snap', this.x, this.y, 0.5);
          } else {
            this.until = now + W.biteGapMs * warn;
            this.setScale(0.9, 1.1);
          }
        }
        if (!this.hopping) {
          this.lift = 0;
          this.halt();
          this.setRotation(this.angleTo(target));
          return;
        }
        this.lift = Math.sin(((this.until - now) / W.biteMs) * Math.PI) * 0.6;
        return this.moveAt(this.course, (W.bitePx * 1000) / W.biteMs);
      case 'rest':
        this.halt();
        if (now < this.until) return;
        this.side *= -1;
        this.again = now + (W.againMs[0] + Math.random() * (W.againMs[1] - W.againMs[0])) * rest;
        return this.run();
      case 'roll':
        return this.run();
      case 'toPile':
        if (!this.pile || now >= this.until) return this.run();
        if (this.distanceTo(this.pile) > 26) return this.chaseToward(this.pile, this.speed * 1.45, now);
        this.run();
        this.again = now + 300;
        this.host.hideInPile(this);
    }
  }

  /** Steps out of the way of a shot, now and then. True while it does. */
  private dodge(now: number): boolean {
    if (this.mode === 'roll') {
      if (now >= this.until) return false;
      this.moveAt(this.course, W.dodgeSpeed);
      return true;
    }
    if (now < this.dodgeAt || (this.mode !== 'run' && this.mode !== 'dance' && this.mode !== 'toPile')) return false;
    const from = this.host.shotComing(this, W.dodgePx);
    if (from === null) return false;
    this.showAlert(false);
    this.mode = 'roll';
    this.lift = 0;
    this.until = now + W.dodgeMs;
    this.dodgeAt = now + W.dodgeEveryMs * this.host.difficulty.rest;
    this.side *= -1;
    this.course = from + (this.side * Math.PI) / 2;
    this.again = Math.max(this.again, now + W.dodgeMs + 150);
    this.setTexture('weasel-rolling').setScale(1);
    this.host.playAt('whoosh', this.x, this.y, 0.4);
    return true;
  }

  private run(): void {
    this.mode = 'run';
    this.lift = 0;
    this.setTexture('weasel').setScale(1);
  }
}
