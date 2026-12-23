import Phaser from 'phaser';
import { ENEMIES, WALLABY, WORLD, type WallabyAttack } from '../config/balance';
import { weightedPick } from '../systems/boss';
import type { Vec2 } from '../systems/movement';
import { Boss } from './Boss';
import type { Target } from './Enemy';

/**
 * The Furious Wallaby, boss of the Stormy Fiord:
 * - bound: hop after hop, each onto a red circle
 * - wave: slams the ground, and rings of water roll out, with gaps to slip through; then it is out of breath
 * - storm: drums with its feet until lightning comes
 */
export class Wallaby extends Boss<WallabyAttack, typeof WALLABY> {
  private from: Vec2 = { x: 0, y: 0 };
  private to: Vec2 = { x: 0, y: 0 };
  private upAt = 0;
  private downAt = 0;
  private left = 0;
  private nextAt = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'wallaby', ENEMIES.wallaby, WALLABY, (ctx, last, rng) => weightedPick({ bound: 3, wave: ctx.distance < 460 ? 3 : 1.5, storm: ctx.canSummon ? 2.5 : 0 }, last, rng, 'bound'));
  }

  protected maySummon(): boolean {
    return true;
  }

  protected windUp(attack: WallabyAttack, target: Target): void {
    this.setRotation(this.angleTo(target));
    if (attack === 'bound') this.setScale(0.9, 1.1);
    else this.setScale(1.12);
  }

  protected begin(attack: WallabyAttack, target: Target, now: number): void {
    if (attack === 'storm') {
      this.host.bossStomp(this.x, this.y, 90, 0);
      this.host.dropRocks(this.enraged ? WALLABY.enrageBolts : WALLABY.bolts);
      return;
    }
    this.left = attack === 'bound' ? (this.enraged ? WALLABY.enrageHops : WALLABY.hops) : this.enraged ? WALLABY.enrageRings : WALLABY.rings;
    this.nextAt = now;
    if (attack === 'bound') this.hop(target, now);
  }

  protected act(attack: WallabyAttack, target: Target, now: number): void {
    this.halt();
    if (attack === 'bound') this.bounding(target, now);
    else if (attack === 'wave') this.waving(target, now);
  }

  private hop(target: Target, now: number): void {
    const d = Math.min(WALLABY.hopMaxPx, this.distanceTo(target));
    const a = this.angleTo(target);
    const r = this.stats.radius + 6;
    this.from = { x: this.x, y: this.y };
    this.to = { x: Phaser.Math.Clamp(this.x + Math.cos(a) * d, r, WORLD.width - r), y: Phaser.Math.Clamp(this.y + Math.sin(a) * d, r, WORLD.height - r) };
    this.upAt = now;
    this.downAt = now + this.warnMs(WALLABY.hopMs);
    this.untargetable = true;
    this.passThrough(true);
    this.setRotation(a);
    this.host.playAt('boing', this.x, this.y);
    this.warnCircle(this.to.x, this.to.y, WALLABY.hopRadius, now, this.downAt);
  }

  private bounding(target: Target, now: number): void {
    if (!this.untargetable) {
      if (now >= this.nextAt) this.hop(target, now);
      return;
    }
    const t = Math.min(1, (now - this.upAt) / (this.downAt - this.upAt));
    this.setPosition(this.from.x + (this.to.x - this.from.x) * t, this.from.y + (this.to.y - this.from.y) * t);
    this.lift = Math.sin(t * Math.PI) * 5;
    this.setScale(1.1, 0.9);
    if (t < 1) return;
    this.untargetable = false;
    this.passThrough(false);
    this.lift = 0;
    this.setScale(0.9, 1.1); // down on its haunches, ready to go again
    this.nextAt = now + WALLABY.hopRestMs;
    this.host.bossStomp(this.x, this.y, WALLABY.hopRadius, WALLABY.hopDamage);
    if (--this.left <= 0 && this.active) this.exposed(WALLABY.hopDazeMs, 1, now);
  }

  private waving(target: Target, now: number): void {
    this.setRotation(this.angleTo(target));
    if (now < this.nextAt) return;
    if (this.left-- > 0) {
      this.nextAt = now + WALLABY.ringEveryMs;
      this.host.bossStomp(this.x, this.y, 70, 0);
      this.host.ringWave(this.x, this.y);
    } else this.exposed(WALLABY.tiredMs, WALLABY.tiredDamageMul, now);
  }
}
