import type Phaser from 'phaser';
import type { MortarWeaponStats } from '../config/balance';
import type { Enemy } from '../entities/Enemy';
import { sfx } from '../audio/sfx';
import type { Vec2 } from '../systems/movement';
import { idOf } from '../view/ids';
import type { PropView, ViewEvent } from '../view/types';

interface Cloud extends Vec2 {
  r: number;
  until: number;
  next: number;
  how: NonNullable<MortarWeaponStats['cloud']>;
  puffs: Phaser.GameObjects.Image[];
}

interface Vortex extends Vec2 {
  img: Phaser.GameObjects.Image;
  until: number;
  next: number;
  how: NonNullable<MortarWeaponStats['pull']>;
}

/** What the kiwi leaves standing about on the ground: clouds of spores, and whirls of sand that drag predators in. */
export class Fields {
  private clouds: Cloud[] = [];
  private whirls: Vortex[] = [];

  constructor(
    private scene: Phaser.Scene,
    private hurt: (e: Enemy, damage: number) => void,
    private emit: (e: ViewEvent) => void,
  ) {}

  addCloud(at: Vec2, r: number, how: Cloud['how'], now: number): void {
    const puffs = Array.from({ length: 9 }, (_, i) => {
      const a = i * 2.4;
      const d = i ? r * (0.25 + 0.055 * i) : 0;
      const p = this.scene.add.image(at.x + Math.cos(a) * d, at.y + Math.sin(a) * d, 'soft-light').setTint(i % 2 ? 0x9a5ac8 : 0xc88ae8).setDepth(23).setAlpha(0);
      return p.setScale((r * 1.5) / p.width);
    });
    this.clouds.push({ x: at.x, y: at.y, r, until: now + how.ms, next: now + how.everyMs * 0.6, how, puffs });
    this.emit({ type: 'cloud', x: at.x, y: at.y, radius: r, ms: how.ms });
    sfx.play('spores', at);
  }

  addVortex(at: Vec2, ms: number, how: Vortex['how'], now: number): void {
    const img = this.scene.add.image(at.x, at.y, 'whirl').setDepth(7).setAlpha(0.9);
    this.whirls.push({ x: at.x, y: at.y, img, until: now + ms, next: now + how.everyMs * 0.5, how });
    sfx.play('vortex', at);
  }

  update(now: number, dtMs: number, enemies: readonly Enemy[]): void {
    for (const c of this.clouds) {
      const left = Math.min(1, (c.until - now) / 700);
      c.puffs.forEach((p, i) => p.setAlpha(Math.max(0, Math.min(left, p.alpha / 0.34 + dtMs / 250)) * 0.34).setRotation(now / 1500 + i));
      if (now < c.next) continue;
      c.next += c.how.everyMs;
      for (const e of enemies) {
        if (!e.active || e.untargetable || Math.hypot(e.x - c.x, e.y - c.y) > c.r + e.stats.radius * 0.5) continue;
        e.chill(c.how.slowMul, c.how.everyMs * 1.4, now, 0xd0a0f0);
        this.hurt(e, c.how.damage);
      }
    }
    for (const v of this.whirls) {
      v.img.setRotation(now / 90).setScale(1 + 0.08 * Math.sin(now / 60));
      const bite = now >= v.next;
      if (bite) v.next += v.how.everyMs;
      for (const e of enemies) {
        if (!e.active || e.untargetable) continue;
        const d = Math.hypot(e.x - v.x, e.y - v.y);
        if (d > v.how.px) continue;
        // The heavier, the less it moves; a boss hardly notices.
        const hold = Math.max(e.stats.knockbackTaken ? 0.55 : 0, Math.min(1, e.stats.knockbackTaken * 1.4));
        const step = Math.min(Math.max(0, d - 14), (v.how.speed * hold * (1.25 - d / v.how.px) * dtMs) / 1000);
        if (step > 0) e.drag(((v.x - e.x) / d) * step, ((v.y - e.y) / d) * step);
        if (bite && d < v.how.px * 0.75) this.hurt(e, v.how.damage);
      }
    }
    this.clouds = this.clouds.filter((c) => now < c.until || (c.puffs.forEach((p) => p.destroy()), false));
    this.whirls = this.whirls.filter((v) => now < v.until || (v.img.destroy(), false));
  }

  views(): PropView[] {
    return this.whirls.map((v) => ({ id: idOf(v.img), kind: 'vortex', x: v.x, y: v.y, rotation: 0, lift: 0, held: false, visible: true }));
  }
}
