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
  pool: Phaser.GameObjects.Graphics | null;
  puffs: Phaser.GameObjects.Image[];
}

interface Vortex extends Vec2 {
  img: Phaser.GameObjects.Image;
  until: number;
  next: number;
  how: NonNullable<MortarWeaponStats['pull']>;
}

/** Stands there and does something: a pocket geyser between two eruptions, a storm buoy, a mine, a beehive. */
interface Stand extends Vec2 {
  img: Phaser.GameObjects.Image;
  kind: 'geyser' | 'buoy' | 'puffer' | 'hive';
  since: number;
  until: number;
  next: number;
  zap: MortarWeaponStats['zap'] | null;
  bees: MortarWeaponStats['bees'] | null;
  /** A mine: who it goes off for, and what then. Once it swells up, `litAt` says since when. */
  trip: MortarWeaponStats['trip'] | null;
  litAt: number;
  burst?: () => void;
  /** When it last struck each. */
  struck: WeakMap<Enemy, number>;
}

/** What the kiwi leaves standing about on the ground: clouds of spores, and whirls of sand that drag predators in. */
export class Fields {
  private clouds: Cloud[] = [];
  private whirls: Vortex[] = [];
  private stands: Stand[] = [];

  constructor(
    private scene: Phaser.Scene,
    private hurt: (e: Enemy, damage: number) => void,
    private emit: (e: ViewEvent) => void,
    private spark: (path: Vec2[], from?: number) => void,
    private bee: (from: Vec2, to: Vec2, how: NonNullable<MortarWeaponStats['bees']>) => void = () => {},
  ) {}

  addCloud(at: Vec2, r: number, how: Cloud['how'], now: number): void {
    if (how.look === 'lava') {
      const pool = this.scene.add.graphics({ x: at.x, y: at.y }).setDepth(3);
      this.clouds.push({ x: at.x, y: at.y, r, until: now + how.ms, next: now + how.everyMs * 0.6, how, pool, puffs: [] });
      this.emit({ type: 'cloud', x: at.x, y: at.y, radius: r, ms: how.ms, look: 'lava' });
      sfx.play('lava', at);
      return;
    }
    const puffs = Array.from({ length: 9 }, (_, i) => {
      const a = i * 2.4;
      const d = i ? r * (0.25 + 0.055 * i) : 0;
      const p = this.scene.add.image(at.x + Math.cos(a) * d, at.y + Math.sin(a) * d, 'soft-light').setTint(i % 2 ? 0x9a5ac8 : 0xc88ae8).setDepth(23).setAlpha(0);
      return p.setScale((r * 1.5) / p.width);
    });
    this.clouds.push({ x: at.x, y: at.y, r, until: now + how.ms, next: now + how.everyMs * 0.6, how, pool: null, puffs });
    this.emit({ type: 'cloud', x: at.x, y: at.y, radius: r, ms: how.ms });
    sfx.play('spores', at);
  }

  addVortex(at: Vec2, ms: number, how: Vortex['how'], now: number): void {
    const img = this.scene.add.image(at.x, at.y, 'whirl').setDepth(7).setAlpha(0.9);
    this.whirls.push({ x: at.x, y: at.y, img, until: now + ms, next: now + how.everyMs * 0.5, how });
    sfx.play('vortex', at);
  }

  addStand(kind: Stand['kind'], at: Vec2, ms: number, now: number, { zap = null, bees = null }: { zap?: Stand['zap']; bees?: Stand['bees'] } = {}): void {
    const img = this.scene.add.image(at.x, at.y, kind).setDepth(7);
    this.stands.push({ x: at.x, y: at.y, img, kind, since: now, until: now + ms, next: now + 260, zap, bees, trip: null, litAt: 0, struck: new WeakMap() });
    sfx.play(kind === 'buoy' ? 'buoy' : kind === 'hive' ? 'hive' : 'bubble', at);
  }

  /** Lies there for `ms` at most, and goes off for the first one to come close. */
  addMine(at: Vec2, ms: number, trip: NonNullable<Stand['trip']>, now: number, burst: () => void): void {
    const img = this.scene.add.image(at.x, at.y, 'puffer').setDepth(7);
    this.stands.push({ x: at.x, y: at.y, img, kind: 'puffer', since: now, until: now + ms + trip.fuseMs, next: now + 200, zap: null, bees: null, trip, litAt: 0, burst, struck: new WeakMap() });
  }

  update(now: number, dtMs: number, enemies: readonly Enemy[]): void {
    for (const c of this.clouds) {
      const left = Math.min(1, (c.until - now) / 700);
      c.puffs.forEach((p, i) => p.setAlpha(Math.max(0, Math.min(left, p.alpha / 0.34 + dtMs / 250)) * 0.34).setRotation(now / 1500 + i));
      if (c.pool) this.drawLava(c, now);
      if (now < c.next) continue;
      c.next += c.how.everyMs;
      for (const e of [...enemies]) {
        if (!e.active || e.untargetable || Math.hypot(e.x - c.x, e.y - c.y) > c.r + e.stats.radius * 0.5) continue;
        if (c.pool && (e.fireproof || e.lift > 0.3)) continue;
        e.chill(c.how.slowMul, c.how.everyMs * 1.4, now, c.pool ? 0xffb070 : 0xd0a0f0);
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
    for (const s of this.stands) this.stand(s, now, enemies);
    const over = this.stands.filter((s) => now >= s.until);
    this.stands = this.stands.filter((s) => now < s.until);
    for (const s of over) {
      s.img.destroy();
      s.burst?.();
    }
    this.clouds = this.clouds.filter((c) => now < c.until || (c.puffs.forEach((p) => p.destroy()), c.pool?.destroy(), false));
    this.whirls = this.whirls.filter((v) => now < v.until || (v.img.destroy(), false));
  }

  private stand(s: Stand, now: number, enemies: readonly Enemy[]): void {
    const { zap, bees, trip } = s;
    if (trip) return this.mine(s, trip, now, enemies);
    if (bees) {
      s.img.setAngle(Math.sin(now / 38) * 4);
      if (now < s.next) return;
      s.next = now + 90;
      const close = enemies.filter((e) => e.active && !e.untargetable && Math.hypot(e.x - s.x, e.y - s.y) <= bees.px);
      if (!close.length) return;
      s.next = now + bees.everyMs;
      this.bee(s, close[Math.floor(Math.random() * close.length)], bees);
      return;
    }
    s.img.setScale(s.kind === 'geyser' ? 1 + 0.07 * Math.sin(now / 45) : 1 + 0.04 * Math.sin(now / 160)).setRotation(s.kind === 'buoy' ? Math.sin(now / 240) * 0.14 : 0);
    if (!zap || now < s.next) return;
    s.next = now + 70; // looks again soon, if there is nobody
    // Everyone in turn: whoever it struck longest ago.
    const close = enemies.filter((e) => e.active && !e.untargetable && Math.hypot(e.x - s.x, e.y - s.y) <= zap.px + e.stats.radius);
    const e = close.sort((a, b) => (s.struck.get(a) ?? 0) - (s.struck.get(b) ?? 0) || Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
    if (!e) return;
    s.next = now + zap.everyMs;
    s.struck.set(e, now);
    this.spark([s, { x: e.x, y: e.y }], 2.6);
    sfx.play('zap', e, 0.8);
    this.hurt(e, zap.damage);
    if (e.active && e.stats.knockbackTaken > 0) e.shock(zap.stunMs, now);
  }

  private mine(s: Stand, trip: NonNullable<Stand['trip']>, now: number, enemies: readonly Enemy[]): void {
    if (!s.litAt) {
      s.img.setScale(1 + 0.05 * Math.sin(now / 220));
      const near = now >= s.next && enemies.some((e) => e.active && !e.untargetable && Math.hypot(e.x - s.x, e.y - s.y) <= trip.px + e.stats.radius);
      if (!near && now < s.until - trip.fuseMs) return;
      s.litAt = now;
      s.until = now + trip.fuseMs;
      sfx.play('inflate', s);
    }
    s.img.setScale(1 + 1.1 * Math.min(1, (now - s.litAt) / trip.fuseMs)).setAngle(Math.sin(now / 22) * 6);
  }

  private drawLava(c: Cloud, now: number): void {
    const g = c.pool!;
    const k = Math.max(0.05, Math.min(1, (c.until - now) / 700, (now - (c.until - c.how.ms)) / 180));
    g.clear();
    for (const [r, color, a] of [[1, 0x3a120a, 0.85], [0.93, 0xd8380a, 0.95], [0.74 + 0.04 * Math.sin(now / 140), 0xff8a1e, 0.95], [0.42 + 0.05 * Math.sin(now / 190), 0xffd860, 0.95]] as const) g.fillStyle(color, a * k).fillCircle(0, 0, c.r * r * (0.6 + 0.4 * k));
  }

  views(): PropView[] {
    const stands = this.stands.map((s): PropView => ({ id: idOf(s.img), kind: s.kind, x: s.x, y: s.y, rotation: 0, lift: 0, held: false, visible: true, ...(s.trip && { size: s.img.scaleX }) }));
    return [...stands, ...this.vortexViews()];
  }

  private vortexViews(): PropView[] {
    return this.whirls.map((v) => ({ id: idOf(v.img), kind: 'vortex', x: v.x, y: v.y, rotation: 0, lift: 0, held: false, visible: true }));
  }
}
