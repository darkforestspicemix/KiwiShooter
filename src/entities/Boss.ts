import Phaser from 'phaser';
import { SHOCK, type EnemyStats } from '../config/balance';
import { easeBoss } from '../config/difficulty';
import { BossBrain, type AttackChooser, type BossBrainConfig, type BossPhase } from '../systems/boss';
import { idOf } from '../view/ids';
import { Enemy, type Target } from './Enemy';

/** The numbers every boss has, next to those of its own attacks. */
export interface BossTuning<A extends string> extends BossBrainConfig<A> {
  dazeTaken: number;
  enrageAt: number;
  enrageSpeedMul: number;
}

const WARNING = 0xe0583a;

/**
 * What bosses share: roam → wind-up → attack → recover, rage below a share of their health, and moments of
 * weakness when they take extra damage. Each boss fills in its attacks.
 */
export abstract class Boss<A extends string, C extends BossTuning<A>> extends Enemy {
  protected brain: BossBrain<A>;
  private weakUntil = 0;
  private weakMul = 1;
  private shockedAt = -1e9;
  private ring?: Phaser.GameObjects.Arc;
  /** Set by the scene: called once when it enrages. */
  onEnrage?: () => void;

  constructor(
    scene: Phaser.Scene,
    texture: string,
    stats: EnemyStats,
    protected readonly cfg: C,
    choose: AttackChooser<A>,
  ) {
    super(scene, texture, stats);
    this.brain = new BossBrain<A>(easeBoss<A, C>(cfg, this.host.difficulty), choose);
  }

  get enraged(): boolean {
    return this.brain.enraged;
  }

  get phase(): BossPhase {
    return this.brain.phase;
  }

  // --- each boss's own ---

  /** Is there room for more minions (or whatever its summoning attack does)? */
  protected abstract maySummon(): boolean;
  protected abstract windUp(attack: A, target: Target, now: number): void;
  protected abstract begin(attack: A, target: Target, now: number): void;
  /** Every frame of an attack. Call finish() when it is done; otherwise it ends at its time cap. */
  protected abstract act(attack: A, target: Target, now: number): void;
  /** Puts everything back, whatever ended the attack. */
  protected tidy(): void {}

  // --- shared ---

  /** Immovable. */
  knock(): void {}

  /** The Kiwi Call only briefly dazes a boss, but it does stop its attack. */
  daze(ms: number, now: number): void {
    super.daze(ms * this.cfg.dazeTaken, now);
  }

  /** Too heavy for a geyser, but it knocks the wind out of it. */
  launch(_to: Target, _ms: number, _dazeMs: number, now: number): void {
    this.shock(0, now);
  }

  /** The map itself got it: a moment of weakness, though not again straight away. */
  shock(_ms: number, now: number): void {
    if (!this.active || this.untargetable || now - this.shockedAt < SHOCK.againMs) return;
    this.shockedAt = now;
    this.exposed(SHOCK.ms, SHOCK.damageMul, now);
  }

  takeHit(damage: number, now: number, fromAngle?: number): boolean {
    if (this.untargetable) return false;
    const died = super.takeHit(damage * (now < this.weakUntil ? this.weakMul : 1), now, fromAngle);
    if (!died && !this.brain.enraged && this.health.fraction < this.cfg.enrageAt) {
      this.brain.enrage();
      this.speed *= this.cfg.enrageSpeedMul;
      this.onEnrage?.();
    }
    return died;
  }

  protected onSpawn(now: number): void {
    this.brain.reset(now);
    this.weakUntil = 0;
    this.shockedAt = -1e9;
    this.setDepth(9);
    this.putRight();
  }

  protected onDeath(): void {
    this.putRight();
    this.scene.cameras.main.shake(300, 0.012);
  }

  protected onKnocked(now: number): void {
    if (this.brain.phase !== 'windup' && this.brain.phase !== 'act') return;
    this.putRight();
    this.brain.interrupt(now, 700);
  }

  protected think(target: Target, now: number): void {
    const changed = this.brain.update(now, { distance: this.distanceTo(target), canSummon: this.brain.summonReady(now) && this.maySummon() }, Math.random);
    if (changed) this.enter(changed, target, now);
    switch (this.brain.phase) {
      case 'roam':
        this.chaseToward(target, this.speed, now);
        break;
      case 'windup':
        this.halt();
        break;
      case 'act':
        this.act(this.brain.attack!, target, now);
        break;
      case 'recover':
        this.moveAt(this.angleTo(target), this.speed * 0.3);
        break;
    }
  }

  private enter(phase: BossPhase, target: Target, now: number): void {
    this.putRight();
    if (phase === 'windup') {
      this.showAlert(true);
      this.windUp(this.brain.attack!, target, now);
    } else if (phase === 'act') this.begin(this.brain.attack!, target, now);
  }

  /** The attack is over. */
  protected finish(now: number): void {
    this.putRight();
    this.brain.endAct(now);
  }

  /** Something went wrong for it: it stands dazed for `ms`, and every hit counts for more. */
  protected exposed(ms: number, mul: number, now: number): void {
    const rest = ms * this.host.difficulty.rest;
    this.putRight();
    this.halt();
    this.brain.interrupt(now, rest);
    this.weakUntil = now + rest;
    this.weakMul = mul;
    super.daze(rest, now); // in full: past the boss's own resistance
  }

  /** How long a warning lasts here and now. */
  protected warnMs(ms: number): number {
    return ms * this.host.difficulty.warn * (this.enraged ? this.brain.windupMul : 1);
  }

  /** A red circle on the ground: be elsewhere by `until`. */
  protected warnCircle(x: number, y: number, radius: number, now: number, until: number): void {
    this.clearCircle();
    const ring = this.scene.add.circle(x, y, radius, WARNING, 0.18).setStrokeStyle(3, WARNING, 0.9).setDepth(6);
    ring.setScale(0.1);
    this.scene.tweens.add({ targets: ring, scale: 1, duration: until - now, ease: 'Sine.Out' });
    this.ring = ring;
    this.host.emitView({ type: 'ring', id: idOf(ring), x, y, radius, color: WARNING, grow: true, untilMs: until });
  }

  private clearCircle(): void {
    if (!this.ring) return;
    this.host.emitView({ type: 'ringEnd', id: idOf(this.ring) });
    this.scene.tweens.killTweensOf(this.ring);
    this.ring.destroy();
    this.ring = undefined;
  }

  private putRight(): void {
    this.showAlert(false);
    this.setScale(1);
    this.lift = 0;
    this.untargetable = false;
    this.setVisible(true);
    this.passThrough(false);
    this.clearCircle();
    this.tidy();
  }

  /** In the air it meets nothing: no trees, no other animals. */
  protected passThrough(on: boolean): void {
    (this.body as Phaser.Physics.Arcade.Body).checkCollision.none = on;
  }
}
