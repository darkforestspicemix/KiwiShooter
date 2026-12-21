import type Phaser from 'phaser';
import type { WeaponStats } from '../config/balance';
import { Cooldown } from '../systems/cooldown';

/** Anything the kiwi can fire. Each weapon keeps its own cooldown, so switching never resets it. */
export abstract class Weapon<S extends WeaponStats = WeaponStats> {
  readonly cooldown: Cooldown;

  constructor(readonly stats: S) {
    this.cooldown = new Cooldown(stats.fireIntervalMs);
  }

  /** Fires if off cooldown. `aim` is the crosshair in world coordinates. Returns true if it fired. */
  tryFire(now: number, origin: Phaser.Math.Vector2, angle: number, aim: Phaser.Math.Vector2): boolean {
    if (!this.cooldown.tryUse(now)) return false;
    this.fire(origin, angle, aim);
    return true;
  }

  protected abstract fire(origin: Phaser.Math.Vector2, angle: number, aim: Phaser.Math.Vector2): void;
}
