import Phaser from 'phaser';
import { ENEMIES, SCORPION as S } from '../config/balance';
import { isFrontalHit } from '../systems/coast';
import { steerToward } from '../systems/aiming';
import { Enemy, type Errand, type Target } from './Enemy';

const FRONT = Phaser.Math.DegToRad(S.frontArcDeg);
const TURN = Phaser.Math.DegToRad(S.turnDegPerSec);

/** Claws held up like a shield, and a sting that comes down over them onto the red circle, where it sticks for a moment. */
export class Scorpion extends Enemy {
  private mode: 'walk' | 'aim' | 'stuck' = 'walk';
  private until = 0;
  private again = 0;
  private at: Target = { x: 0, y: 0 };
  private last = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'scorpion', ENEMIES.scorpion);
  }

  get native(): boolean {
    return true;
  }

  protected onSpawn(now: number): void {
    this.reset(now);
    this.last = now;
  }

  protected onDeath(): void {
    this.clearCircle();
  }

  protected onKnocked(now: number): void {
    this.reset(now);
    this.showAlert(false);
  }

  takeHit(damage: number, now: number, fromAngle?: number): boolean {
    const guarded = this.mode !== 'stuck' && this.status !== 'dizzy' && fromAngle !== undefined && isFrontalHit(this.rotation, fromAngle, FRONT);
    if (!guarded) return super.takeHit(damage, now, fromAngle);
    const r = this.stats.radius;
    this.host.blocked(this.x + Math.cos(this.rotation) * r, this.y + Math.sin(this.rotation) * r);
    // On the easier levels more gets past the claws.
    return super.takeHit(damage * Math.min(1, S.frontMul + (this.host.difficulty.throughSpines - 0.5) * 0.9), now, fromAngle);
  }

  protected runErrand(errand: Errand, now: number): void {
    this.chaseToward(errand.to, this.speed * errand.speedMul, now);
  }

  protected think(target: Target, now: number): void {
    const dt = Math.min(50, now - this.last) / 1000;
    this.last = now;
    if (this.mode === 'aim') {
      this.halt();
      if (now < this.until) return;
      this.clearCircle();
      this.showAlert(false);
      this.setScale(1.1, 0.9);
      this.mode = 'stuck';
      this.until = now + S.stuckMs * this.host.difficulty.rest;
      this.host.playAt('sting', this.at.x, this.at.y);
      this.host.bossStomp(this.at.x, this.at.y, S.stingRadius, S.stingDamage, true);
      return;
    }
    if (this.mode === 'stuck') {
      this.halt();
      if (now >= this.until) this.reset(now);
      return;
    }
    const facing = steerToward(this.rotation, this.angleTo(target), TURN * dt);
    const d = this.distanceTo(target);
    const off = Math.abs(Phaser.Math.Angle.Wrap(this.angleTo(target) - facing));
    if (d < S.stingRange && off < 0.7 && now >= this.again) {
      this.mode = 'aim';
      this.halt();
      this.at = { x: target.x, y: target.y };
      this.until = now + S.stingWarnMs * this.host.difficulty.warn;
      this.warnCircle(target.x, target.y, S.stingRadius, now, this.until);
      this.showAlert(true);
      this.setScale(1.14); // tail up
      return;
    }
    if (d > 70) this.chaseToward(target, this.speed * (off < 0.8 ? 1 : 0.5), now);
    else this.halt();
    this.setRotation(facing); // crabs along sideways while it turns: a kiwi that circles it gets behind the claws
  }

  private reset(now: number): void {
    this.mode = 'walk';
    this.again = now + S.againMs * this.host.difficulty.rest;
    this.setScale(1);
    this.clearCircle();
  }
}
