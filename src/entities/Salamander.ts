import Phaser from 'phaser';
import { ENEMIES, SALAMANDER as S } from '../config/balance';
import { Enemy, type Target } from './Enemy';

/** The Fire Salamander: in no hurry, at home on lava. Fills its throat, then sweeps a jet of fire after the kiwi. */
export class Salamander extends Enemy {
  private mode: 'walk' | 'inhale' | 'breathe' | 'tired' = 'walk';
  private until = 0;
  private again = 0;
  private puffAt = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'salamander', ENEMIES.salamander);
  }

  get fireproof(): boolean {
    return true;
  }

  protected onSpawn(now: number): void {
    this.again = now + 900;
    this.walk();
  }

  protected onKnocked(now: number): void {
    if (this.mode !== 'walk') this.again = now + S.againMs * 0.6;
    this.showAlert(false);
    this.walk();
  }

  protected think(target: Target, now: number): void {
    const d = this.distanceTo(target);
    switch (this.mode) {
      case 'walk':
        if (d < S.breathRange && now >= this.again) {
          this.mode = 'inhale';
          this.until = now + S.inhaleMs * this.host.difficulty.warn;
          this.setTexture('salamander-hot').setScale(1.1); // head up, throat glowing
          this.showAlert(true);
          return this.halt();
        }
        if (d < S.nearPx * 0.6) {
          this.halt();
          return void this.setRotation(this.angleTo(target));
        }
        return this.chaseToward(target, this.speed, now, Math.sin(now / 420) * 0.18);
      case 'inhale':
        this.halt();
        this.setRotation(this.angleTo(target));
        if (now < this.until) return;
        this.showAlert(false);
        this.mode = 'breathe';
        this.until = now + S.breathMs;
        this.puffAt = now;
        this.setScale(1.1, 0.9);
        this.host.playAt('fireBreath', this.x, this.y);
        return;
      case 'breathe': {
        this.halt();
        const step = Phaser.Math.DegToRad(S.turnDegPerSec) / 60;
        this.setRotation(Phaser.Math.Angle.RotateTo(this.rotation, this.angleTo(target), step));
        while (now >= this.puffAt && this.puffAt < this.until) {
          this.puffAt += S.everyMs;
          const a = this.rotation + Phaser.Math.DegToRad((Math.random() - 0.5) * S.spreadDeg);
          const r = this.stats.radius * 1.5;
          this.host.fireEnemyShot(this.x + Math.cos(this.rotation) * r, this.y + Math.sin(this.rotation) * r, a, S.flameSpeed * (0.85 + Math.random() * 0.3), S.flameRange, S.flameDamage, 'flame');
        }
        if (now < this.until) return;
        this.mode = 'tired';
        this.until = now + S.tiredMs * this.host.difficulty.rest;
        this.setTexture('salamander').setScale(0.95, 1.05);
        return;
      }
      case 'tired':
        this.halt();
        if (now < this.until) return;
        this.again = now + S.againMs * this.host.difficulty.rest;
        this.walk();
    }
  }

  private walk(): void {
    this.mode = 'walk';
    this.setTexture('salamander').setScale(1);
  }
}
