import Phaser from 'phaser';
import { UPGRADE_TUNING, type MortarWeaponStats } from '../config/balance';
import { clampToRange } from '../systems/aiming';
import { Weapon } from './Weapon';

export type BlastHandler = (x: number, y: number, radius: number, damage: number) => void;
export type LaunchHandler = (from: { x: number; y: number }, to: { x: number; y: number }, flightMs: number) => void;

/** Lobs an egg over obstacles to the aim point; it bursts on landing. */
export class MortarWeapon extends Weapon<MortarWeaponStats> {
  constructor(
    stats: MortarWeaponStats,
    private scene: Phaser.Scene,
    private onBlast: BlastHandler,
    private onLaunch: LaunchHandler = () => {},
  ) {
    super(stats);
  }

  protected fire(origin: Phaser.Math.Vector2, _angle: number, aim: Phaser.Math.Vector2): void {
    const { minRangePx, rangePx, flightMs, blastRadius, damage } = this.stats;
    const target = clampToRange(origin, aim, minRangePx, rangePx);
    const scene = this.scene;
    this.onLaunch(origin, target, flightMs);

    // Where it will land, so the player can read the shot.
    const marker = scene.add.circle(target.x, target.y, blastRadius, 0xffd27a, 0.12).setStrokeStyle(2, 0xffd27a, 0.7).setDepth(6);
    const shadow = scene.add.ellipse(origin.x, origin.y, 18, 8, 0x000000, 0.35).setDepth(7);
    const egg = scene.add.image(origin.x, origin.y, 'egg').setDepth(30);

    const arc = { t: 0 };
    scene.tweens.add({
      targets: arc,
      t: 1,
      duration: flightMs,
      onUpdate: () => {
        const x = Phaser.Math.Linear(origin.x, target.x, arc.t);
        const y = Phaser.Math.Linear(origin.y, target.y, arc.t);
        const height = Math.sin(arc.t * Math.PI); // 0 → 1 → 0
        shadow.setPosition(x, y);
        egg.setPosition(x, y - height * 70).setScale(1 + height * 0.6).setRotation(arc.t * Math.PI * 3);
      },
      onComplete: () => {
        egg.destroy();
        shadow.destroy();
        marker.destroy();
        this.burst(target.x, target.y);
        this.onBlast(target.x, target.y, blastRadius, damage);
        this.clusterBlasts(target.x, target.y);
      },
    });
  }

  /** Cluster Eggs upgrade: small extra blasts around the impact, a moment later. */
  private clusterBlasts(x: number, y: number): void {
    const n = this.stats.cluster ?? 0;
    const { mortarClusterRadiusMul: rMul, mortarClusterDamageMul: dMul, mortarClusterSpreadPx: spread } = UPGRADE_TUNING;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.6;
      const cx = x + Math.cos(a) * spread;
      const cy = y + Math.sin(a) * spread;
      this.scene.time.delayedCall(140 + i * 70, () => this.onBlast(cx, cy, this.stats.blastRadius * rMul, this.stats.damage * dMul));
    }
  }

  private burst(x: number, y: number): void {
    const scene = this.scene;
    const r = this.stats.blastRadius;
    const ring = scene.add.circle(x, y, r * 0.3).setStrokeStyle(8, 0xffe9b0, 1).setDepth(25);
    scene.tweens.add({ targets: ring, scale: 1 / 0.3, alpha: 0, duration: 320, ease: 'Cubic.Out', onComplete: () => ring.destroy() });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const shard = scene.add.ellipse(x, y, 10, 6, 0xf4ecd8).setDepth(26).setRotation(a);
      scene.tweens.add({
        targets: shard,
        x: x + Math.cos(a) * r * 0.8,
        y: y + Math.sin(a) * r * 0.8,
        alpha: 0,
        duration: 320,
        onComplete: () => shard.destroy(),
      });
    }
    scene.cameras.main.shake(150, 0.008);
  }
}
