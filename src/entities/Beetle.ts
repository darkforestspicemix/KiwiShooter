import Phaser from 'phaser';
import { BEETLE as B, ENEMIES } from '../config/balance';
import { Enemy, type Target } from './Enemy';

/** The Bombardier Beetle: turns its back and lets off three boiling puffs. Beaten, it goes off all at once. */
export class Beetle extends Enemy {
  private mode: 'walk' | 'turn' | 'spray' | 'rest' = 'walk';
  private until = 0;
  private again = 0;
  private puffs = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'beetle', ENEMIES.beetle);
  }

  protected onSpawn(now: number): void {
    this.again = now + 900 + Math.random() * 800;
    this.walk();
  }

  protected onDeath(): void {
    if (!this.leaving) this.host.fuse(this.x, this.y, B.popRadius, B.popMs, B.popDamage, B.popEnemyDamage);
  }

  protected onKnocked(now: number): void {
    if (this.mode !== 'walk') this.again = now + B.againMs * 0.5;
    this.showAlert(false);
    this.walk();
  }

  protected think(target: Target, now: number): void {
    switch (this.mode) {
      case 'walk':
        if (this.distanceTo(target) < B.sprayRange && now >= this.again) {
          this.mode = 'turn';
          this.until = now + B.turnMs * this.host.difficulty.warn;
          this.setTexture('beetle-open').setScale(0.95, 1.05); // wing cases up, behind raised
          this.showAlert(true);
          return this.halt();
        }
        return this.chaseToward(target, this.speed, now, Math.sin(now / 330) * 0.25);
      case 'turn':
        this.halt();
        // Aims until just before, then stays with it: step aside.
        if (this.until - now > 160) this.setRotation(Phaser.Math.Angle.RotateTo(this.rotation, this.angleTo(target) + Math.PI, 0.13));
        if (now < this.until) return;
        this.showAlert(false);
        this.mode = 'spray';
        this.puffs = 0;
        this.until = now;
        return;
      case 'spray':
        if (this.puffs === B.puffs) {
          this.halt();
          if (now < this.until) return;
          this.mode = 'rest';
          this.until = now + B.restMs * this.host.difficulty.rest;
          this.setTexture('beetle').setScale(1);
          return;
        }
        if (now < this.until) return this.moveAt(this.rotation, (B.scootPx * 1000) / B.puffEveryMs, false);
        this.puff();
        this.puffs++;
        this.until = now + B.puffEveryMs;
        return;
      case 'rest':
        this.halt();
        if (now < this.until) return;
        this.again = now + B.againMs * this.host.difficulty.rest * (0.8 + Math.random() * 0.4);
        this.walk();
    }
  }

  private puff(): void {
    const back = this.rotation + Math.PI;
    const r = this.stats.radius;
    const arc = Phaser.Math.DegToRad(B.puffArcDeg);
    for (let i = 0; i < B.puffShots; i++) {
      const a = back - arc / 2 + (arc * i) / (B.puffShots - 1);
      this.host.fireEnemyShot(this.x + Math.cos(back) * r, this.y + Math.sin(back) * r, a, B.puffSpeed, B.puffRange, B.puffDamage, 'acid');
    }
    this.host.playAt('acidPuff', this.x, this.y);
  }

  private walk(): void {
    this.mode = 'walk';
    this.setTexture('beetle').setScale(1);
  }
}
