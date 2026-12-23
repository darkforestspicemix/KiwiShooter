import Phaser from 'phaser';
import { COBRA, ENEMIES, WORLD, type CobraAttack } from '../config/balance';
import { fanAngles } from '../systems/hazards';
import { weightedPick } from '../systems/boss';
import { Boss } from './Boss';
import type { Target } from './Enemy';

/**
 * The King Cobra, boss of the Desert:
 * - spit: fans of venom, with the gaps in other places each time
 * - strike: rears up over a red circle, then is there; three or four in a row, the last one nose first into the sand
 * - circle: runs a ring round the kiwi and spits inward
 * - call: vipers, under the sand
 */
export class Cobra extends Boss<CobraAttack, typeof COBRA> {
  private sub: 'none' | 'rear' | 'lunge' = 'none';
  private until = 0;
  private since = 0;
  private left = 0;
  private volley = 0;
  private next = 0;
  private side = 1;
  private from: Target = { x: 0, y: 0 };
  private to: Target = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene) {
    super(scene, 'cobra', ENEMIES.cobra, COBRA, (ctx, last, rng) =>
      weightedPick({ spit: ctx.distance > 180 ? 3 : 1.5, strike: ctx.distance < 560 ? 3.5 : 1.5, circle: ctx.distance < 520 ? 2.2 : 0.8, call: ctx.canSummon ? 2 : 0 }, last, rng, 'spit'),
    );
  }

  protected maySummon(): boolean {
    return this.host.ratsAlive('viper') < COBRA.maxVipersForCall;
  }

  protected tidy(): void {
    this.sub = 'none';
    this.setTexture('cobra');
  }

  protected windUp(attack: CobraAttack, target: Target): void {
    this.setRotation(this.angleTo(target));
    this.rearUp(attack === 'call' ? 1.16 : 1);
  }

  protected begin(attack: CobraAttack, target: Target, now: number): void {
    if (attack === 'call') return void this.host.bossSummon(this.x, this.y, this.enraged ? COBRA.enrageCallCount : COBRA.callCount, 'viper');
    if (attack === 'spit') {
      this.left = this.enraged ? COBRA.enrageVolleys : COBRA.volleys;
      this.next = now;
    } else if (attack === 'strike') {
      this.left = this.enraged ? COBRA.enrageStrikes : COBRA.strikes;
      this.aim(target, now);
    } else {
      this.until = now + COBRA.circleMs;
      this.next = now + 500;
      this.side = Math.random() < 0.5 ? 1 : -1;
      this.setScale(1);
    }
  }

  protected act(attack: CobraAttack, target: Target, now: number): void {
    if (attack === 'strike') return this.striking(target, now);
    if (attack === 'circle') return this.circling(target, now);
    this.halt();
    if (attack !== 'spit') return;
    this.rearUp(1);
    this.setRotation(this.angleTo(target));
    if (now < this.next) return;
    if (this.left-- <= 0) return this.finish(now);
    this.next = now + COBRA.spitEveryMs;
    for (const a of fanAngles(this.angleTo(target), COBRA.drops, Phaser.Math.DegToRad(COBRA.spitArcDeg), this.volley++)) this.spit(a);
  }

  private spit(a: number): void {
    this.host.fireEnemyShot(this.x + Math.cos(a) * 26, this.y + Math.sin(a) * 26, a, COBRA.spitSpeed, COBRA.spitRange, COBRA.spitDamage, 'venom');
  }

  /** Head high, hood wide. */
  private rearUp(scale: number): void {
    if (this.texture.key !== 'cobra-reared') this.setTexture('cobra-reared');
    this.setScale(scale);
  }

  private aim(target: Target, now: number): void {
    this.sub = 'rear';
    this.halt();
    this.rearUp(1);
    const a = this.angleTo(target);
    const d = Math.min(COBRA.strikeReachPx, this.distanceTo(target));
    const r = this.stats.radius + 6;
    this.to = { x: Phaser.Math.Clamp(this.x + Math.cos(a) * d, r, WORLD.width - r), y: Phaser.Math.Clamp(this.y + Math.sin(a) * d, r, WORLD.height - r) };
    this.setRotation(a);
    this.until = now + this.warnMs(COBRA.strikeWarnMs);
    this.warnCircle(this.to.x, this.to.y, COBRA.strikeRadius, now, this.until);
    this.showAlert(true);
  }

  private striking(target: Target, now: number): void {
    this.halt();
    if (this.sub === 'rear') {
      if (now < this.until) return;
      this.sub = 'lunge';
      this.showAlert(false);
      this.setTexture('cobra');
      this.setScale(1.14, 0.88);
      this.from = { x: this.x, y: this.y };
      this.since = now;
      this.passThrough(true); // over logs and rocks
      this.host.playAt('snakeStrike', this.x, this.y, 1.3);
    }
    const t = Math.min(1, (now - this.since) / COBRA.strikeMs);
    this.setPosition(this.from.x + (this.to.x - this.from.x) * t, this.from.y + (this.to.y - this.from.y) * t);
    if (t < 1) return;
    this.passThrough(false);
    this.clearCircle();
    this.host.bossStomp(this.x, this.y, COBRA.strikeRadius, COBRA.strikeDamage);
    if (!this.active) return;
    if (--this.left > 0) this.aim(target, now);
    else this.exposed(COBRA.dazeMs, COBRA.dazeDamageMul, now);
  }

  private circling(target: Target, now: number): void {
    if (now >= this.until) return this.finish(now);
    const a = Math.atan2(this.y - target.y, this.x - target.x) + this.side * 0.45;
    this.moveAt(this.angleTo({ x: target.x + Math.cos(a) * COBRA.circlePx, y: target.y + Math.sin(a) * COBRA.circlePx }), COBRA.circleSpeed);
    if (now < this.next) return;
    this.next = now + COBRA.circleSpitMs;
    this.spit(this.angleTo(target));
  }

  onHitObstacle(now: number): void {
    if (this.brain.phase === 'act' && this.brain.attack === 'circle') {
      if (now - this.since < 250) return;
      this.since = now;
      this.side *= -1; // back the other way
    } else super.onHitObstacle(now);
  }
}
