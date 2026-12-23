import Phaser from 'phaser';
import { ENEMIES, STAG, type StagAttack } from '../config/balance';
import { weightedPick } from '../systems/boss';
import { fanAngles } from '../systems/hazards';
import { Boss } from './Boss';
import type { Target } from './Enemy';

/**
 * The Stag, boss of the Autumn Forest:
 * - rush: two or three runs with its head down, each aimed anew. Into a tree, and its antlers are stuck.
 * - gale: blows fans of leaves; the gaps move from one to the next
 * - bellow: calls rats, who hide in the leaves
 */
export class Stag extends Boss<StagAttack, typeof STAG> {
  private runsLeft = 0;
  private running = false;
  private runAt = 0;
  private angle_ = 0;
  private from = { x: 0, y: 0 };
  private goal = 0;
  private volley = 0;
  private nextVolley = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'stag', ENEMIES.stag, STAG, (ctx, last, rng) =>
      weightedPick({ rush: ctx.distance > 180 ? 3 : 2, gale: ctx.distance > 130 ? 2.5 : 1, bellow: ctx.canSummon ? 2 : 0 }, last, rng, 'rush'),
    );
  }

  get contactDamage(): number {
    return this.running ? STAG.rushDamage : this.stats.contactDamage;
  }

  protected maySummon(): boolean {
    return this.host.ratsAlive() < STAG.maxRatsForCall;
  }

  protected tidy(): void {
    this.running = false;
  }

  protected windUp(attack: StagAttack, target: Target): void {
    if (attack === 'rush') this.setScale(0.9, 1.1); // pawing the ground
    else this.setScale(1.12);
    this.setRotation(this.angleTo(target));
  }

  protected begin(attack: StagAttack, target: Target, now: number): void {
    if (attack === 'rush') {
      this.runsLeft = this.enraged ? STAG.enrageRushes : STAG.rushes;
      this.aim(target, now, 0);
    } else if (attack === 'gale') {
      this.volley = 0;
      this.nextVolley = now;
      this.setScale(1.12);
      this.host.playAt('gust', this.x, this.y);
    } else this.host.bossSummon(this.x, this.y, this.enraged ? STAG.enrageCallCount : STAG.callCount);
  }

  protected act(attack: StagAttack, target: Target, now: number): void {
    if (attack === 'rush') return this.rush(target, now);
    this.halt();
    if (attack !== 'gale') return;
    this.setRotation(this.angleTo(target));
    if (now < this.nextVolley) return;
    this.nextVolley = now + STAG.galeEveryMs;
    for (const a of fanAngles(this.angleTo(target), STAG.galeLeaves, Phaser.Math.DegToRad(STAG.galeArcDeg), this.volley++))
      this.host.fireEnemyShot(this.x, this.y, a, STAG.galeSpeed, STAG.galeRange, STAG.galeDamage, 'leaf');
  }

  private rush(target: Target, now: number): void {
    if (!this.running) {
      this.halt();
      this.setRotation(this.angle_);
      if (now < this.runAt) return;
      this.showAlert(false);
      this.running = true;
      this.from = { x: this.x, y: this.y };
      this.setScale(1.08, 0.94);
    }
    this.moveAt(this.angle_, STAG.rushSpeed * (this.enraged ? 1.12 : 1));
    if (Math.hypot(this.x - this.from.x, this.y - this.from.y) < this.goal && !this.atEdge()) return;
    this.running = false;
    if (--this.runsLeft > 0) this.aim(target, now, STAG.rushAimMs);
    else this.finish(now);
  }

  private aim(target: Target, now: number, ms: number): void {
    this.running = false;
    this.angle_ = this.angleTo(target);
    this.goal = Math.min(STAG.rushMaxPx, this.distanceTo(target) + STAG.rushPastPx);
    this.runAt = now + this.warnMs(ms);
    if (!ms) return;
    this.setScale(0.9, 1.1);
    this.showAlert(true);
  }

  private atEdge(): boolean {
    const b = this.body as Phaser.Physics.Arcade.Body;
    return b.blocked.left || b.blocked.right || b.blocked.up || b.blocked.down;
  }

  onHitObstacle(now: number): void {
    if (!this.running) return super.onHitObstacle(now);
    this.host.playAt('thunk', this.x, this.y);
    this.scene.cameras.main.shake(150, 0.008);
    this.exposed(STAG.stuckMs, STAG.stuckDamageMul, now);
  }
}
