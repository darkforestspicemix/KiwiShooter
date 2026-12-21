import Phaser from 'phaser';
import type { BoomerangWeaponStats, HomingWeaponStats } from '../config/balance';
import { Weapon } from './Weapon';
import { BoomerangShot, HuhuBeetle } from './SpecialProjectiles';

type Pos = { x: number; y: number };

export class BoomerangWeapon extends Weapon<BoomerangWeaponStats> {
  constructor(
    stats: BoomerangWeaponStats,
    private scene: Phaser.Scene,
    private group: Phaser.Physics.Arcade.Group,
    private owner: Pos,
  ) {
    super(stats);
  }

  protected fire(origin: Phaser.Math.Vector2, angle: number): void {
    const { speed, returnSpeed, rangePx, damage } = this.stats;
    const shot = new BoomerangShot(this.scene, origin.x, origin.y, angle, speed, returnSpeed, rangePx, damage, this.owner);
    this.scene.add.existing(shot);
    this.group.add(shot);
    shot.launch();
  }
}

export class HomingWeapon extends Weapon<HomingWeaponStats> {
  constructor(
    stats: HomingWeaponStats,
    private scene: Phaser.Scene,
    private group: Phaser.Physics.Arcade.Group,
    private findTarget: (x: number, y: number, range: number) => (Pos & { active: boolean }) | null,
  ) {
    super(stats);
  }

  protected fire(origin: Phaser.Math.Vector2, angle: number): void {
    const { perShot, speed, turnRateDeg, seekRangePx, lifetimeMs, damage } = this.stats;
    for (let i = 0; i < perShot; i++) {
      // Fan out a little so a swarm spreads before homing in.
      const a = angle + (i - (perShot - 1) / 2) * 0.5;
      const b = new HuhuBeetle(this.scene, origin.x, origin.y, a, speed, Phaser.Math.DegToRad(turnRateDeg), seekRangePx, lifetimeMs, damage, this.findTarget);
      this.scene.add.existing(b);
      this.group.add(b);
    }
  }
}
