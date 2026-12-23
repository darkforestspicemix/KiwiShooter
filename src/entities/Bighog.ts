import Phaser from 'phaser';
import { BIGHOG, ENEMIES, type BighogAttack } from '../config/balance';
import { easeBoss } from '../config/difficulty';
import { BossBrain, weightedPick, type BossPhase } from '../systems/boss';
import { bighogWeights, isFrontalHit, reflectAngle } from '../systems/coast';
import { Enemy, type Target } from './Enemy';

const TURN_RATE = Phaser.Math.DegToRad(BIGHOG.turnDegPerSec);
const FRONT_ARC = Phaser.Math.DegToRad(BIGHOG.frontArcDeg);

/**
 * Giant Hedgehog, boss of the Coast. Its spines block most of the damage from shots that hit its face.
 * - roll: curls up ("!"), then rolls at the kiwi, bouncing off rocks and the map edge; barely hurt while rolling,
 *   then dizzy and exposed from every side
 * - quills: bristles, then fires a ring of quills (two rings when enraged)
 * - call: brings in hedgehogs
 */
export class Bighog extends Enemy {
  private brain = new BossBrain<BighogAttack>(easeBoss<BighogAttack, typeof BIGHOG>(BIGHOG, this.host.difficulty), (ctx, last, rng) => weightedPick(bighogWeights(ctx.distance, ctx.canSummon), last, rng, 'roll'));
  private rolling = false;
  private rollAngle = 0;
  private rollUntil = 0;
  private dizzyUntil = 0;
  private lastBounceAt = 0;
  private bounces = 0;
  private rollHit = false;
  private lastThinkAt = 0;
  private thinkMs = 0;
  onEnrage?: () => void;

  constructor(scene: Phaser.Scene) {
    super(scene, 'bighog', ENEMIES.bighog);
  }

  get enraged(): boolean {
    return this.brain.enraged;
  }

  get phase(): BossPhase {
    return this.brain.phase;
  }

  get isRolling(): boolean {
    return this.rolling;
  }

  get contactDamage(): number {
    if (!this.rolling) return this.stats.contactDamage;
    if (this.rollHit) return 0; // one hit per roll
    this.rollHit = true;
    return BIGHOG.rollDamage;
  }

  protected onSpawn(now: number): void {
    this.brain.reset(now);
    this.rolling = false;
    this.dizzyUntil = 0;
    this.setTexture('bighog');
    this.setDepth(9);
  }

  protected onDeath(): void {
    this.scene.cameras.main.shake(300, 0.012);
  }

  knock(): void {}

  daze(ms: number, now: number): void {
    super.daze(ms * BIGHOG.dazeTaken, now);
  }

  protected onKnocked(now: number): void {
    if (this.brain.phase === 'windup' || this.brain.phase === 'act') {
      this.stopRolling();
      this.brain.interrupt(now, BIGHOG.recoverMs.roll);
      this.showAlert(false);
      this.setScale(1);
    }
  }

  takeHit(damage: number, now: number, fromAngle?: number): boolean {
    let mul = 1;
    if (this.rolling) mul = BIGHOG.rollDamageTakenMul;
    else if (now < this.dizzyUntil) mul = BIGHOG.dizzyDamageMul;
    else if (fromAngle !== undefined && isFrontalHit(this.rotation, fromAngle, FRONT_ARC)) {
      mul = this.host.difficulty.throughSpines;
      if (mul < 1) this.host.blocked(this.x + Math.cos(this.rotation) * this.stats.radius, this.y + Math.sin(this.rotation) * this.stats.radius);
    }
    const died = super.takeHit(damage * mul, now, fromAngle);
    if (!died && !this.brain.enraged && this.health.fraction < BIGHOG.enrageAt) {
      this.brain.enrage();
      this.speed *= BIGHOG.enrageSpeedMul;
      this.onEnrage?.();
    }
    return died;
  }

  /** Rolling into a rock or log bounces it off; otherwise it just steers round. */
  onHitObstacle(now: number, obstacle?: { x: number; y: number }): void {
    if (this.rolling && obstacle) {
      if (now - this.lastBounceAt < 80) return; // one bounce per contact
      this.lastBounceAt = now;
      this.rollAngle = reflectAngle(this.rollAngle, Phaser.Math.Angle.Between(obstacle.x, obstacle.y, this.x, this.y));
      this.scene.cameras.main.shake(60, 0.003);
      this.bounces++;
      return;
    }
    super.onHitObstacle(now, obstacle);
  }

  /** It turns slowly, so a kiwi that circles it can get past the spines on its face. */
  private turnTo(angle: number): void {
    this.setRotation(Phaser.Math.Angle.RotateTo(this.rotation, angle, (TURN_RATE * this.thinkMs) / 1000));
  }

  protected moveAt(angle: number, speed: number, face = true): void {
    super.moveAt(angle, speed, false);
    if (face) this.turnTo(angle);
  }

  protected think(target: Target, now: number): void {
    this.thinkMs = Math.min(100, now - this.lastThinkAt); // after a daze it doesn't catch up in one go
    this.lastThinkAt = now;
    const dist = this.distanceTo(target);
    const canSummon = this.brain.summonReady(now) && this.host.ratsAlive('hedgehog') < BIGHOG.maxHedgehogsForCall;
    const changed = this.brain.update(now, { distance: dist, canSummon }, Math.random);
    if (changed) this.enterPhase(changed, target, now);

    switch (this.brain.phase) {
      case 'roam':
        this.chaseToward(target, this.speed, now);
        break;
      case 'windup':
        this.halt();
        if (this.brain.attack !== 'roll') this.turnTo(this.angleTo(target));
        break;
      case 'act':
        if (this.rolling) this.roll(now);
        else this.halt();
        break;
      case 'recover':
        this.moveAt(this.angleTo(target), this.speed * 0.3);
        break;
    }
  }

  private roll(now: number): void {
    // Bounce off the edge of the map too.
    const r = this.stats.radius + 2;
    const W = this.scene.physics.world.bounds;
    if ((this.x <= W.x + r && Math.cos(this.rollAngle) < 0) || (this.x >= W.right - r && Math.cos(this.rollAngle) > 0)) {
      this.rollAngle = Math.PI - this.rollAngle;
      this.bounces++;
    }
    if ((this.y <= W.y + r && Math.sin(this.rollAngle) < 0) || (this.y >= W.bottom - r && Math.sin(this.rollAngle) > 0)) {
      this.rollAngle = -this.rollAngle;
      this.bounces++;
    }
    this.moveAt(this.rollAngle, BIGHOG.rollSpeed * (this.enraged ? 1.15 : 1), false);
    this.rotation += 0.35; // spinning ball
    if (now >= this.rollUntil || this.bounces >= BIGHOG.rollMaxBounces) {
      this.stopRolling();
      this.brain.endAct(now);
      // Dizzy and exposed: full-length daze (skips the boss reduction).
      const ms = BIGHOG.dizzyMs * this.host.difficulty.rest;
      this.dizzyUntil = now + ms;
      super.daze(ms, now);
    }
  }

  private enterPhase(phase: BossPhase, target: Target, now: number): void {
    const attack = this.brain.attack;
    if (phase !== 'act') this.stopRolling();
    if (phase === 'windup') {
      this.showAlert(true);
      if (attack === 'roll') {
        this.setTexture('bighog-ball');
        this.rollAngle = this.angleTo(target);
      } else {
        this.setScale(1.15); // bristling
      }
      return;
    }
    this.showAlert(false);
    this.setScale(1);
    if (phase !== 'act') return;
    if (attack === 'roll') {
      this.rolling = true;
      this.host.playAt('roll', this.x, this.y);
      this.rollUntil = now + BIGHOG.rollMs;
      this.bounces = 0;
      this.rollHit = false;
      this.setTexture('bighog-ball');
    } else if (attack === 'quills') {
      this.fireQuills(0);
      if (this.enraged) this.scene.time.delayedCall(180, () => this.active && this.fireQuills(Math.PI / BIGHOG.quillCount));
    } else {
      this.host.bossSummon(this.x, this.y, this.enraged ? BIGHOG.enrageCallCount : BIGHOG.callCount, 'hedgehog');
    }
  }

  private fireQuills(offset: number): void {
    for (let i = 0; i < BIGHOG.quillCount; i++) {
      const a = offset + (i / BIGHOG.quillCount) * Math.PI * 2;
      this.host.fireEnemyShot(this.x + Math.cos(a) * 30, this.y + Math.sin(a) * 30, a, BIGHOG.quillSpeed, BIGHOG.quillRange, BIGHOG.quillDamage, 'quill');
    }
  }

  private stopRolling(): void {
    if (!this.rolling && this.texture.key === 'bighog') return;
    this.rolling = false;
    this.setTexture('bighog');
  }
}
