import type Phaser from 'phaser';
import { KIWI, WORLD, type RockConfig } from '../config/balance';
import type { Enemy } from '../entities/Enemy';
import type { Vec2 } from '../systems/movement';
import { idOf } from '../view/ids';
import type { HazardHost } from './Hazard';

/** Where something will come down, how wide, and how much harder than usual. */
export interface Spot extends Vec2 {
  r: number;
  mul: number;
}

interface Rock extends Spot {
  lands: number;
  ring: Phaser.GameObjects.Arc;
  edge: Phaser.GameObjects.Arc;
  stone: Phaser.GameObjects.Image | null;
}

/** Rocks from the crater, stalactites from the ceiling: a circle warns, then it lands on whoever is still there. */
export class RockFall {
  protected readonly color: number = 0xff6a2a;
  protected pending: Rock[] = [];
  private nextAt: number;

  constructor(
    protected host: HazardHost,
    private cfg: RockConfig,
    private look: 'boulder' | 'stalactite' | null,
  ) {
    this.nextAt = this.gap() * 1.4;
  }

  private gap(): number {
    const [a, b] = this.cfg.everyMs;
    return a + Math.random() * (b - a);
  }

  /** Lets some fall by themselves during a wave, and lands those on their way. Returns how many it let go just now. */
  update(now: number): number {
    let fresh = 0;
    if (!this.host.fighting) this.nextAt = Math.max(this.nextAt, now + 2500);
    else if (now >= this.nextAt) {
      const [a, b] = this.cfg.atOnce;
      fresh = a + Math.floor(Math.random() * (b - a + 1));
      this.drop(fresh);
      this.nextAt = now + this.gap();
    }
    for (const r of this.pending.filter((q) => now >= q.lands)) this.land(r);
    return fresh;
  }

  /** The first lands near the kiwi, the others around it. */
  drop(n: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = i === 0 ? Math.random() * 60 : 90 + Math.random() * (this.cfg.nearKiwiPx - 90);
      const clamp = (v: number, max: number) => Math.min(max - 30, Math.max(30, v));
      this.one(this.aim({ x: clamp(this.host.kiwi.x + Math.cos(a) * d, WORLD.width), y: clamp(this.host.kiwi.y + Math.sin(a) * d, WORLD.height) }), i * 110);
    }
  }

  protected aim(at: Vec2): Spot {
    return { ...at, r: this.cfg.radius, mul: 1 };
  }

  private one(s: Spot, later: number): void {
    const { host, cfg, color, look } = this;
    const { scene, now } = host;
    const lands = now + cfg.warnMs * host.difficulty.warn + later;
    const edge = scene.add.circle(s.x, s.y, s.r).setStrokeStyle(2, color, 0.5).setDepth(23); // how far it will reach, from the start
    const ring = scene.add.circle(s.x, s.y, s.r, color, 0.16).setStrokeStyle(3, color, 0.85).setDepth(23);
    ring.setScale(0.15);
    scene.tweens.add({ targets: ring, scale: 1, duration: lands - now, ease: 'Sine.Out' });
    host.emit({ type: 'ring', id: idOf(ring), x: s.x, y: s.y, radius: s.r, color, grow: true, untilMs: lands });
    let stone: Phaser.GameObjects.Image | null = null;
    if (look) {
      stone = scene.add.image(s.x, s.y - 420, `falling-${look}`).setDepth(41).setAlpha(0);
      scene.tweens.add({ targets: stone, y: s.y, alpha: { from: 0.2, to: 1 }, delay: lands - now - 380, duration: 380, ease: 'Quad.In' });
      host.emit({ type: 'drop', x: s.x, y: s.y, look, landsAt: lands, radius: s.r });
    }
    this.pending.push({ ...s, lands, ring, edge, stone });
  }

  /** What it looks and sounds like as it hits the ground. */
  protected strike(s: Spot): void {
    this.host.dust(s, s.r);
    this.host.play('rockfall', s);
    this.host.shake(110, 0.005);
  }

  /** Does this one mind? */
  protected spares(_e: Enemy): boolean {
    return false;
  }

  protected afterHit(_e: Enemy, _s: Spot): void {}

  private land(r: Rock): void {
    const { host, cfg } = this;
    this.pending = this.pending.filter((q) => q !== r);
    host.emit({ type: 'ringEnd', id: idOf(r.ring) });
    host.scene.tweens.killTweensOf(r.stone ? [r.ring, r.stone] : r.ring);
    r.ring.destroy();
    r.edge.destroy();
    r.stone?.destroy();
    this.strike(r);
    for (const e of host.enemies()) {
      if (e.untargetable || Math.hypot(e.x - r.x, e.y - r.y) > r.r + e.stats.radius) continue;
      if (!this.spares(e)) host.hurtEnemy(e, cfg.enemyDamage * r.mul);
      if (e.active) this.afterHit(e, r);
    }
    if (Math.hypot(host.kiwi.x - r.x, host.kiwi.y - r.y) <= r.r + KIWI.radius * 0.6) host.hurtKiwi(cfg.damage * r.mul);
  }
}
