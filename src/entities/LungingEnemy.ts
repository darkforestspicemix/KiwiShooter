import Phaser from 'phaser';
import type { EnemyStats, LungeConfig } from '../config/balance';
import { Lunge, lungeDistance, type LungeState } from '../systems/behaviours';
import { easeLunge } from '../config/difficulty';
import { Enemy, type Target } from './Enemy';

/**
 * Chases, then stops and telegraphs ("!"), then lunges in a straight line it locked in at the
 * start of the wind-up, so the player can sidestep. Base for the cat's pounce and the dog's charge.
 */
export abstract class LungingEnemy extends Enemy {
  protected lunge: Lunge;
  private lungeCfg: LungeConfig;
  private lockedAngle = 0;
  private lungeGoalPx = 0;
  private lungeFrom = { x: 0, y: 0 };

  constructor(
    scene: Phaser.Scene,
    texture: string,
    stats: EnemyStats,
    lungeCfg: LungeConfig,
    private lungeSpeed: number,
    private lungeDamage: number,
  ) {
    super(scene, texture, stats);
    this.lungeCfg = easeLunge(lungeCfg, this.host.difficulty);
    this.lunge = new Lunge(this.lungeCfg);
  }

  get isLunging(): boolean {
    return this.lunge.state === 'lunge';
  }

  get contactDamage(): number {
    return this.isLunging ? this.lungeDamage : this.stats.contactDamage;
  }

  protected onSpawn(now: number): void {
    this.lunge.reset(now);
  }

  protected onKnocked(now: number): void {
    // A good Scatter blast cancels a wind-up or lunge.
    if (this.lunge.state === 'windup' || this.lunge.state === 'lunge') this.lunge.interrupt(now);
    this.setScale(1);
    this.showAlert(false); // no-op while dazed: the stars stay
  }

  protected think(target: Target, now: number): void {
    const changed = this.lunge.update(now, this.distanceTo(target));
    if (changed) this.enterState(changed, target);
    switch (this.lunge.state) {
      case 'chase':
        this.chaseToward(target, this.speed, now);
        break;
      case 'windup':
        this.halt();
        break;
      case 'lunge':
        // Ends by distance, so it reaches the same spot whatever the frame rate.
        if (Phaser.Math.Distance.Between(this.lungeFrom.x, this.lungeFrom.y, this.x, this.y) >= this.lungeGoalPx) {
          this.lunge.endLunge(now);
          this.setScale(1);
          this.moveAt(this.angleTo(target), this.speed * 0.35);
        } else {
          this.moveAt(this.lockedAngle, this.lungeSpeed);
        }
        break;
      case 'recover':
        this.moveAt(this.angleTo(target), this.speed * 0.35);
        break;
    }
  }

  private enterState(state: LungeState, target: Target): void {
    this.showAlert(state === 'windup');
    if (state === 'windup') {
      this.lockedAngle = this.angleTo(target);
      this.lungeGoalPx = lungeDistance(this.distanceTo(target), this.lungeCfg.overshootPx, this.lungeCfg.maxLungePx);
      this.setRotation(this.lockedAngle);
      this.setScale(0.85, 1.15); // crouch
    } else if (state === 'lunge') {
      this.lungeFrom = { x: this.x, y: this.y };
      this.setScale(1.1, 0.9); // stretched out
    } else {
      this.setScale(1);
    }
  }
}
