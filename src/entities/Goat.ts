import Phaser from 'phaser';
import { ENEMIES, GOAT, WORLD, type GoatAttack } from '../config/balance';
import { weightedPick } from '../systems/boss';
import { Boss } from './Boss';
import type { Target } from './Enemy';

/**
 * The Goat, boss of the Volcano:
 * - ram: a long charge. Into a rock or a tree, and it is stunned.
 * - leap: up and over everything, onto the red circle
 * - quake: a stomp that shakes rocks out of the sky
 * Lava doesn't bother it.
 */
export class Goat extends Boss<GoatAttack, typeof GOAT> {
  private ramming = false;
  private angle_ = 0;
  private from = { x: 0, y: 0 };
  private goal = 0;
  private to = { x: 0, y: 0 };
  private upAt = 0;
  private downAt = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'goat', ENEMIES.goat, GOAT, (ctx, last, rng) => weightedPick({ ram: ctx.distance > 200 ? 3 : 1.5, leap: 2.5, quake: ctx.canSummon ? 2.5 : 0 }, last, rng, 'ram'));
  }

  /** Fire in its horns: lava is home to it. */
  get fireproof(): boolean {
    return true;
  }

  get contactDamage(): number {
    return this.ramming ? GOAT.ramDamage : this.stats.contactDamage;
  }

  protected maySummon(): boolean {
    return true;
  }

  protected tidy(): void {
    this.ramming = false;
  }

  protected windUp(attack: GoatAttack, target: Target): void {
    this.angle_ = this.angleTo(target);
    this.setRotation(this.angle_);
    if (attack === 'ram') this.goal = Math.min(GOAT.ramMaxPx, this.distanceTo(target) + GOAT.ramPastPx);
    if (attack === 'quake') this.setScale(1.12);
    else this.setScale(0.9, 1.1);
  }

  protected begin(attack: GoatAttack, target: Target, now: number): void {
    this.from = { x: this.x, y: this.y };
    if (attack === 'ram') {
      this.ramming = true;
      this.setScale(1.08, 0.94);
    } else if (attack === 'leap') {
      const d = Math.min(GOAT.leapMaxPx, this.distanceTo(target));
      const a = this.angleTo(target);
      const r = this.stats.radius + 6;
      this.to = { x: Phaser.Math.Clamp(this.x + Math.cos(a) * d, r, WORLD.width - r), y: Phaser.Math.Clamp(this.y + Math.sin(a) * d, r, WORLD.height - r) };
      this.upAt = now;
      this.downAt = now + this.warnMs(GOAT.leapMs);
      this.untargetable = true;
      this.passThrough(true);
      this.warnCircle(this.to.x, this.to.y, GOAT.leapRadius, now, this.downAt);
    } else {
      this.host.bossStomp(this.x, this.y, 90, 0);
      this.host.dropRocks(this.enraged ? GOAT.enrageQuakeRocks : GOAT.quakeRocks);
    }
  }

  protected act(attack: GoatAttack, _target: Target, now: number): void {
    if (attack === 'ram') {
      if (Math.hypot(this.x - this.from.x, this.y - this.from.y) >= this.goal) this.finish(now);
      else this.moveAt(this.angle_, GOAT.ramSpeed * (this.enraged ? 1.12 : 1));
      return;
    }
    this.halt();
    if (attack !== 'leap') return;
    const t = Math.min(1, (now - this.upAt) / (this.downAt - this.upAt));
    this.setPosition(this.from.x + (this.to.x - this.from.x) * t, this.from.y + (this.to.y - this.from.y) * t);
    this.lift = Math.sin(t * Math.PI) * 6;
    this.setScale(1.1, 0.9); // legs tucked, as in any leap
    if (t < 1) return;
    this.finish(now);
    this.host.bossStomp(this.x, this.y, GOAT.leapRadius, GOAT.leapDamage);
    if (this.active) this.exposed(GOAT.leapDazeMs, 1, now);
  }

  onHitObstacle(now: number): void {
    if (!this.ramming) return super.onHitObstacle(now);
    this.host.playAt('thunk', this.x, this.y);
    this.scene.cameras.main.shake(180, 0.01);
    this.exposed(GOAT.stunMs, GOAT.stunDamageMul, now);
  }
}
