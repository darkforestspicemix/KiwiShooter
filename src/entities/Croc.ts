import Phaser from 'phaser';
import { CROC, ENEMIES, type CrocAttack } from '../config/balance';
import { evenGaps } from '../systems/hazards';
import { weightedPick } from '../systems/boss';
import { Boss } from './Boss';
import type { Target } from './Enemy';

/**
 * The Old Crocodile, boss of the Swamp:
 * - dive: sinks into the mud, a wake heads for the kiwi, and it breaches on the red circle, belly first
 * - sweep: its tail, all the way round, and the mud that flies off it
 * - snap: jaws first, two or three times; a tree between them holds it fast
 * - call: leeches
 */
export class Croc extends Boss<CrocAttack, typeof CROC> {
  private sub: 'none' | 'wake' | 'below' | 'breach' | 'aim' | 'snap' = 'none';
  private until = 0;
  private since = 0;
  private heading = 0;
  private goal = 0;
  private left = 0;
  private from: Target = { x: 0, y: 0 };
  private bump?: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene) {
    super(scene, 'croc', ENEMIES.croc, CROC, (ctx, last, rng) =>
      weightedPick({ dive: ctx.distance > 320 ? 3.5 : 2, sweep: ctx.distance < CROC.sweepMaxRange ? 4 : 0, snap: 3, call: ctx.canSummon ? 2 : 0 }, last, rng, 'snap'),
    );
  }

  get contactDamage(): number {
    return this.sub === 'snap' ? CROC.snapDamage : this.stats.contactDamage;
  }

  protected maySummon(): boolean {
    return this.host.ratsAlive('leech') < CROC.maxLeechesForCall;
  }

  protected tidy(): void {
    this.sub = 'none';
    this.bump?.destroy();
    this.bump = undefined;
  }

  protected windUp(attack: CrocAttack, target: Target, now: number): void {
    this.setRotation(this.angleTo(target));
    if (attack === 'dive') this.setScale(1.1, 0.8);
    else if (attack === 'call') this.setScale(1.12);
    else if (attack === 'sweep') {
      this.setRotation(this.angleTo(target) + 0.9);
      this.setScale(0.9, 1.1);
      this.warnCircle(this.x, this.y, CROC.sweepRadius, now, now + this.warnMs(CROC.windupMs.sweep));
    } else this.setScale(0.9, 1.1);
  }

  protected begin(attack: CrocAttack, target: Target, now: number): void {
    if (attack === 'call') this.host.bossSummon(this.x, this.y, this.enraged ? CROC.enrageCallCount : CROC.callCount, 'leech');
    else if (attack === 'sweep') this.sweep();
    else if (attack === 'snap') {
      this.left = this.enraged ? CROC.enrageSnaps : CROC.snaps;
      this.aim(target, now, 0); // the wind-up was the first aim
    } else {
      this.sub = 'wake';
      this.until = now + CROC.wakeMs;
      this.untargetable = true;
      this.setVisible(false);
      this.passThrough(true);
      this.bump = this.scene.add.image(this.x, this.y, 'mud-bump').setDepth(6);
      this.host.playAt('plop', this.x, this.y, 1.4);
    }
  }

  protected act(attack: CrocAttack, target: Target, now: number): void {
    if (attack === 'dive') this.dive(target, now);
    else if (attack === 'snap') this.snap(target, now);
    else {
      this.halt();
      if (attack === 'sweep') this.setRotation(this.rotation + 0.4);
    }
  }

  private sweep(): void {
    this.setScale(1.1, 0.9);
    this.host.playAt('whoosh', this.x, this.y, 1.3);
    if (this.host.bossStomp(this.x, this.y, CROC.sweepRadius, CROC.sweepDamage)) this.host.shoveKiwi(this, 150);
    for (const a of evenGaps(Math.random() * Math.PI, CROC.mudBalls)) this.host.fireEnemyShot(this.x + Math.cos(a) * 60, this.y + Math.sin(a) * 60, a, CROC.mudSpeed, CROC.mudRange, CROC.mudDamage, 'mudclod');
  }

  private dive(target: Target, now: number): void {
    if (this.sub === 'wake') {
      this.moveAt(this.angleTo(target), CROC.wakeSpeed * (this.enraged ? 1.2 : 1));
      this.bump?.setPosition(this.x, this.y).setRotation(this.rotation);
      if (this.distanceTo(target) > 34 && now < this.until) return;
      if (!this.host.clearAt(this.x, this.y) && now < this.until + 1200) return;
      this.halt();
      this.sub = 'below';
      this.until = now + this.warnMs(CROC.breachWarnMs);
      this.warnCircle(this.x, this.y, CROC.breachRadius, now, this.until);
      this.host.playAt('bubble', this.x, this.y, 1.2);
      return;
    }
    this.halt();
    if (this.sub === 'below') {
      this.bump?.setScale(1 + 0.12 * Math.sin(now / 35));
      if (now < this.until) return;
      this.sub = 'breach';
      this.since = now;
      this.bump?.setVisible(false);
      this.setVisible(true);
      this.setRotation(this.angleTo(target));
      this.setScale(1.1, 0.9);
      this.host.playAt('splash', this.x, this.y);
      return;
    }
    const t = Math.min(1, (now - this.since) / 420);
    this.lift = Math.sin(t * Math.PI) * 3.4;
    if (t < 1) return;
    this.host.bossStomp(this.x, this.y, CROC.breachRadius, CROC.breachDamage);
    if (this.active) this.exposed(CROC.breachDazeMs, CROC.breachDazeDamageMul, now);
  }

  private aim(target: Target, now: number, ms: number): void {
    this.sub = 'aim';
    this.heading = this.angleTo(target);
    this.goal = Math.min(CROC.snapMaxPx, this.distanceTo(target) + CROC.snapPastPx);
    this.until = now + this.warnMs(ms);
    if (!ms) return;
    this.setScale(0.9, 1.1);
    this.showAlert(true);
  }

  private snap(target: Target, now: number): void {
    if (this.sub === 'aim') {
      this.halt();
      this.setRotation(this.heading);
      if (now < this.until) return;
      this.showAlert(false);
      this.sub = 'snap';
      this.from = { x: this.x, y: this.y };
      this.until = now + 1400;
      this.setScale(1.1, 0.9);
      this.host.playAt('snap', this.x, this.y);
    }
    this.moveAt(this.heading, CROC.snapSpeed * (this.enraged ? 1.12 : 1));
    if (now < this.until && this.distanceTo(this.from) < this.goal) return;
    if (--this.left > 0) this.aim(target, now, CROC.snapAimMs);
    else this.finish(now);
  }

  onHitObstacle(now: number): void {
    if (this.sub !== 'snap') return super.onHitObstacle(now);
    this.host.playAt('thunk', this.x, this.y);
    this.scene.cameras.main.shake(150, 0.008);
    this.exposed(CROC.stuckMs, CROC.stuckDamageMul, now);
  }
}
