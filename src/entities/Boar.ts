import Phaser from 'phaser';
import { BOAR, ENEMIES } from '../config/balance';
import { easeBoss } from '../config/difficulty';
import { BossBrain, boarChooser, type BossPhase } from '../systems/boss';
import type { BoarAttack } from '../config/balance';
import { Enemy, type Target } from './Enemy';
import { idOf } from '../view/ids';

/**
 * Wild Boar boss. Roams, then picks an attack, always with a wind-up:
 * charge (stuns itself on trees and takes extra damage), stomp (red circle), summon (rats).
 * Below 40% health it enrages: faster, quicker attacks, more rats.
 */
export class Boar extends Enemy {
  private brain = new BossBrain<BoarAttack>(easeBoss<BoarAttack, typeof BOAR>(BOAR, this.host.difficulty), boarChooser);
  private chargeAngle = 0;
  private chargeFrom = { x: 0, y: 0 };
  private chargeGoalPx = 0;
  private wallStunnedUntil = 0;
  private telegraph?: Phaser.GameObjects.Arc;
  /** Set by the scene: called once when it enrages. */
  onEnrage?: () => void;

  constructor(scene: Phaser.Scene) {
    super(scene, 'boar', ENEMIES.boar);
  }

  get enraged(): boolean {
    return this.brain.enraged;
  }

  get phase(): BossPhase {
    return this.brain.phase;
  }

  get contactDamage(): number {
    return this.brain.phase === 'act' && this.brain.attack === 'charge' ? BOAR.chargeDamage : this.stats.contactDamage;
  }

  protected onSpawn(now: number): void {
    this.brain.reset(now);
    this.wallStunnedUntil = 0;
    this.setDepth(9);
    this.clearTelegraph();
  }

  protected onDeath(): void {
    this.clearTelegraph();
    this.scene.cameras.main.shake(300, 0.012);
  }

  /** Immovable: knockback does nothing. */
  knock(): void {}

  /** The Kiwi Call only briefly dazes the boss, but it does cancel its wind-up. */
  daze(ms: number, now: number): void {
    super.daze(ms * BOAR.dazeTaken, now);
  }

  protected onKnocked(now: number): void {
    if (this.brain.phase === 'windup' || this.brain.phase === 'act') this.cancelAttack(now, BOAR.recoverMs.charge);
  }

  takeHit(damage: number, now: number, fromAngle?: number): boolean {
    const mul = now < this.wallStunnedUntil ? BOAR.wallStunDamageMul : 1;
    const died = super.takeHit(damage * mul, now, fromAngle);
    if (!died && !this.brain.enraged && this.health.fraction < BOAR.enrageAt) {
      this.brain.enrage();
      this.speed *= BOAR.enrageSpeedMul;
      this.onEnrage?.();
    }
    return died;
  }

  onHitObstacle(now: number): void {
    if (this.brain.phase === 'act' && this.brain.attack === 'charge') {
      // Charged into a tree: stunned and vulnerable.
      const ms = BOAR.wallStunMs * this.host.difficulty.rest;
      this.cancelAttack(now, ms);
      this.velocity.set(0, 0);
      this.wallStunnedUntil = now + ms;
      super.daze(ms, now); // full length: skip the boss daze reduction
      this.scene.cameras.main.shake(150, 0.008);
      return;
    }
    super.onHitObstacle(now);
  }

  protected think(target: Target, now: number): void {
    const dist = this.distanceTo(target);
    const canSummon = this.brain.summonReady(now) && this.host.ratsAlive() < BOAR.maxRatsForSummon;
    const changed = this.brain.update(now, { distance: dist, canSummon }, Math.random);
    if (changed) this.enterPhase(changed, target, now);

    switch (this.brain.phase) {
      case 'roam':
        this.chaseToward(target, this.speed, now);
        break;
      case 'windup':
        this.halt();
        if (this.brain.attack === 'charge') this.setRotation(this.chargeAngle);
        break;
      case 'act':
        if (this.brain.attack === 'charge') {
          const travelled = Phaser.Math.Distance.Between(this.chargeFrom.x, this.chargeFrom.y, this.x, this.y);
          if (travelled >= this.chargeGoalPx) this.enterPhase(this.brain.endAct(now), target, now);
          else this.moveAt(this.chargeAngle, BOAR.chargeSpeed * (this.enraged ? 1.15 : 1));
        } else {
          this.halt();
        }
        break;
      case 'recover':
        this.moveAt(this.angleTo(target), this.speed * 0.3);
        break;
    }
  }

  private enterPhase(phase: BossPhase, target: Target, now: number): void {
    const attack = this.brain.attack;
    if (phase === 'windup') {
      this.showAlert(true);
      if (attack === 'charge') {
        this.chargeAngle = this.angleTo(target);
        this.chargeGoalPx = Math.min(BOAR.chargeMaxPx, this.distanceTo(target) + BOAR.chargeOvershootPx);
        this.setScale(0.9, 1.1); // digging in
      } else if (attack === 'stomp') {
        this.startStompTelegraph(now);
      } else {
        this.setScale(1.12); // rearing up to squeal
      }
      return;
    }
    this.showAlert(false);
    this.setScale(1);
    if (phase === 'act') {
      if (attack === 'charge') {
        this.chargeFrom = { x: this.x, y: this.y };
        this.setScale(1.08, 0.94);
      } else if (attack === 'stomp') {
        this.clearTelegraph();
        this.host.bossStomp(this.x, this.y, BOAR.stompRadius, BOAR.stompDamage);
      } else if (attack === 'summon') {
        this.host.bossSummon(this.x, this.y, this.enraged ? BOAR.enrageSummonCount : BOAR.summonCount);
      }
    } else {
      this.clearTelegraph();
    }
  }

  private cancelAttack(now: number, ms: number): void {
    this.brain.interrupt(now, ms);
    this.showAlert(false);
    this.setScale(1);
    this.clearTelegraph();
  }

  /** Red circle on the ground that grows to the stomp radius during the wind-up. */
  private startStompTelegraph(now: number): void {
    this.clearTelegraph();
    const ring = this.scene.add.circle(this.x, this.y, 10, 0xe0583a, 0.18).setStrokeStyle(3, 0xe0583a, 0.9).setDepth(6);
    this.telegraph = ring;
    const windup = BOAR.windupMs.stomp * this.host.difficulty.warn * (this.enraged ? BOAR.enrageWindupMul : 1);
    this.scene.tweens.add({ targets: ring, radius: BOAR.stompRadius, duration: windup, ease: 'Sine.Out' });
    this.host.emitView({ type: 'ring', id: idOf(ring), x: this.x, y: this.y, radius: BOAR.stompRadius, color: 0xe0583a, grow: true, untilMs: now + windup });
  }

  private clearTelegraph(): void {
    if (!this.telegraph) return;
    this.host.emitView({ type: 'ringEnd', id: idOf(this.telegraph) });
    this.scene.tweens.killTweensOf(this.telegraph);
    this.telegraph.destroy();
    this.telegraph = undefined;
  }
}
