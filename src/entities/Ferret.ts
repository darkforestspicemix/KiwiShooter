import Phaser from 'phaser';
import { ENEMIES, FERRET, WORLD, type FerretAttack } from '../config/balance';
import { weightedPick } from '../systems/boss';
import type { Vec2 } from '../systems/movement';
import { Boss } from './Boss';
import type { Target } from './Enemy';

/**
 * The Ferret, boss of the Geyser Fields:
 * - vent: dives into a geyser. A few near the kiwi bubble up, and it shoots out of one of them, onto its nose.
 * - dash: a quick zigzag
 * - summon: "Dook dook!" brings rats
 */
export class Ferret extends Boss<FerretAttack, typeof FERRET> {
  private sub: 'dive' | 'under' | 'fly' | 'aim' | 'dash' = 'aim';
  private from: Vec2 = { x: 0, y: 0 };
  private to: Vec2 = { x: 0, y: 0 };
  private since = 0;
  private until = 0;
  private left = 0;
  private heading = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'ferret', ENEMIES.ferret, FERRET, (ctx, last, rng) => weightedPick({ vent: 3, dash: ctx.distance < 520 ? 3 : 1.5, summon: ctx.canSummon ? 2 : 0 }, last, rng, 'dash'));
  }

  get contactDamage(): number {
    return this.sub === 'dash' ? FERRET.dashDamage : this.stats.contactDamage;
  }

  protected maySummon(): boolean {
    return this.host.ratsAlive() < FERRET.maxRatsForCall;
  }

  protected tidy(): void {
    this.sub = 'aim';
  }

  protected windUp(attack: FerretAttack, target: Target): void {
    this.setRotation(this.angleTo(target));
    if (attack === 'summon') this.setScale(1.12);
    else this.setScale(0.9, 1.1);
  }

  protected begin(attack: FerretAttack, target: Target, now: number): void {
    if (attack === 'summon') {
      const n = this.enraged ? FERRET.enrageCallCount : FERRET.callCount;
      this.host.bossSummon(this.x, this.y, n, 'rat');
    } else if (attack === 'dash') {
      this.left = this.enraged ? FERRET.enrageDashes : FERRET.dashes;
      this.aim(target, now);
    } else {
      const vent = this.host.nearestVent(this) ?? this;
      this.soar('dive', vent, Math.max(FERRET.diveMs, this.distanceTo(vent) * 1.3), now);
    }
  }

  protected act(attack: FerretAttack, target: Target, now: number): void {
    if (attack === 'dash') return this.dashing(target, now);
    this.halt();
    if (attack === 'vent') this.venting(target, now);
  }

  private aim(target: Target, now: number): void {
    this.sub = 'aim';
    const swerve = this.left > 1 ? FERRET.dashSwerve * (this.left % 2 ? 1 : -1) : 0;
    this.heading = this.angleTo(target) + swerve;
    this.setRotation(this.heading);
    this.setScale(0.9, 1.1);
    this.until = now + this.warnMs(FERRET.dashAimMs);
  }

  private dashing(target: Target, now: number): void {
    if (this.sub === 'aim') {
      this.halt();
      if (now < this.until) return;
      this.sub = 'dash';
      this.from = { x: this.x, y: this.y };
      this.until = now + 900; // stuck against something: enough
      this.setScale(1.1, 0.9);
    } else if (now >= this.until || this.distanceTo(this.from) >= FERRET.dashPx) this.dashOver(target, now);
    else this.moveAt(this.heading, FERRET.dashSpeed);
  }

  private dashOver(target: Target, now: number): void {
    this.halt();
    if (--this.left > 0) this.aim(target, now);
    else this.finish(now);
  }

  onHitObstacle(now: number): void {
    if (this.sub === 'dash') this.until = now; // the next one starts from here
    else super.onHitObstacle(now);
  }

  private soar(how: 'dive' | 'fly', to: Vec2, ms: number, now: number): void {
    this.sub = how;
    this.from = { x: this.x, y: this.y };
    this.to = { x: to.x, y: to.y };
    this.since = now;
    this.until = now + ms;
    this.untargetable = true;
    this.passThrough(true);
    this.setVisible(true);
    this.setRotation(Math.atan2(to.y - this.y, to.x - this.x));
  }

  private venting(target: Target, now: number): void {
    if (this.sub === 'under') {
      if (now < this.until) return;
      const a = this.angleTo(target);
      const r = this.stats.radius + 6;
      const d = Math.min(FERRET.flyPx, this.distanceTo(target));
      const to = { x: Phaser.Math.Clamp(this.x + Math.cos(a) * d, r, WORLD.width - r), y: Phaser.Math.Clamp(this.y + Math.sin(a) * d, r, WORLD.height - r) };
      const ms = this.warnMs(FERRET.flyMs);
      this.soar('fly', to, ms, now);
      this.warnCircle(to.x, to.y, FERRET.landRadius, now, now + ms);
      return;
    }
    const t = Math.min(1, (now - this.since) / (this.until - this.since));
    this.setPosition(this.from.x + (this.to.x - this.from.x) * t, this.from.y + (this.to.y - this.from.y) * t);
    this.lift = Math.sin(t * Math.PI) * (this.sub === 'fly' ? 6.5 : 3.5);
    this.setScale(1.1, 0.9);
    if (t < 1) return;
    if (this.sub === 'dive') this.goUnder(now);
    else {
      this.host.bossStomp(this.x, this.y, FERRET.landRadius, FERRET.landDamage);
      if (this.active) this.exposed(FERRET.landDazeMs, FERRET.landDazeDamageMul, now);
    }
  }

  private goUnder(now: number): void {
    this.sub = 'under';
    this.lift = 0;
    this.setVisible(false);
    this.host.playAt('plop', this.x, this.y);
    const ms = this.warnMs(FERRET.bubbleMs);
    const spots = this.host.wakeVents(this.enraged ? FERRET.enrageDecoys : FERRET.decoys, ms);
    const out = spots[Math.floor(Math.random() * spots.length)];
    if (out) this.setPosition(out.x, out.y); // it knows its way around down there
    this.until = now + ms;
  }
}
