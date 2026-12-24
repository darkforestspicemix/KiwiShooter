import Phaser from 'phaser';
import { UPGRADE_TUNING, type MortarWeaponStats } from '../config/balance';
import { clampToRange } from '../systems/aiming';
import { Weapon } from './Weapon';

export type BlastHandler = (x: number, y: number, radius: number, damage: number) => void;
/** It stands there now, and will burst after `ms`. */
export type StandHandler = (at: { x: number; y: number }, ms: number) => void;
export type LaunchHandler = (from: { x: number; y: number }, to: { x: number; y: number }, flightMs: number) => void;

/** It lies there until someone steps on it. `burst` sets it off. */
export type MineHandler = (at: { x: number; y: number }, burst: () => void) => void;
/** It rolls there along the ground. `burst` is for wherever it ends. */
export type RollHandler = (from: { x: number; y: number }, angle: number, far: number, burst: (at: { x: number; y: number }) => void) => void;

/** Lobs an egg over obstacles to the aim point; it bursts on landing. The lantern first stands there for a while. */
export class MortarWeapon extends Weapon<MortarWeaponStats> {
  constructor(
    stats: MortarWeaponStats,
    private scene: Phaser.Scene,
    private onBlast: BlastHandler,
    private onLaunch: LaunchHandler = () => {},
    private onStand: StandHandler = () => {},
    private onCloud: (at: { x: number; y: number }) => void = () => {},
    private onMine: MineHandler = () => {},
    private onRoll: RollHandler = () => {},
  ) {
    super(stats);
  }

  protected fire(origin: Phaser.Math.Vector2, _angle: number, aim: Phaser.Math.Vector2): void {
    const { minRangePx, rangePx, flightMs, blastRadius, damage, look, lureMs, cloud, again, roll, trip } = this.stats;
    const target = clampToRange(origin, aim, minRangePx, rangePx);
    const scene = this.scene;
    if (roll) {
      const far = Math.hypot(target.x - origin.x, target.y - origin.y);
      this.onRoll(origin, Math.atan2(target.y - origin.y, target.x - origin.x), far, (at) => {
        this.burst(at.x, at.y);
        this.onBlast(at.x, at.y, blastRadius, damage);
        this.clusterBlasts(at.x, at.y);
      });
      return;
    }
    this.onLaunch(origin, target, flightMs);

    // Where it will land, so the player can read the shot.
    const marker = scene.add.circle(target.x, target.y, blastRadius, 0xffd27a, 0.12).setStrokeStyle(2, 0xffd27a, 0.7).setDepth(6);
    const shadow = scene.add.ellipse(origin.x, origin.y, 18, 8, 0x000000, 0.35).setDepth(7);
    const egg = scene.add.image(origin.x, origin.y, look ?? 'egg').setDepth(30);
    const spins = look ? 1 : 1.5; // lands on its feet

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
        egg.setPosition(x, y - height * 70).setScale(1 + height * 0.6).setRotation(arc.t * Math.PI * 2 * spins);
      },
      onComplete: () => {
        egg.destroy();
        shadow.destroy();
        const burst = (last = true) => {
          if (last) marker.destroy();
          this.burst(target.x, target.y);
          this.onBlast(target.x, target.y, blastRadius, damage);
          if (last) this.clusterBlasts(target.x, target.y);
          if (cloud) this.onCloud(target);
        };
        if (trip) {
          marker.setVisible(false); // it isn't going off just yet
          return this.onMine(target, () => burst());
        }
        if (again) {
          // The first one straight away, the others from where it stands.
          burst(false);
          this.onStand(target, again.times * again.everyMs);
          for (let i = 1; i <= again.times; i++) scene.time.delayedCall(i * again.everyMs, () => burst(i === again.times));
          return;
        }
        if (!lureMs) return burst();
        this.onStand(target, lureMs);
        scene.time.delayedCall(lureMs, () => burst());
      },
    });
  }

  /** Cluster Burst upgrade: small extra blasts around the impact, a moment later. */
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
