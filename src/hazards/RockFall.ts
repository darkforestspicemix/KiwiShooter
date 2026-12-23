import type Phaser from 'phaser';
import { KIWI, WORLD, type RockConfig } from '../config/balance';
import type { Vec2 } from '../systems/movement';
import { idOf } from '../view/ids';
import type { HazardHost } from './Hazard';

interface Rock extends Vec2 {
  lands: number;
  ring: Phaser.GameObjects.Arc;
  stone: Phaser.GameObjects.Image;
}

const RING = 0xff6a2a;

/** Rocks from the crater, stalactites from the ceiling: a circle warns, then it lands on whoever is still there. */
export class RockFall {
  private rocks: Rock[] = [];
  private nextAt: number;

  constructor(
    private host: HazardHost,
    private cfg: RockConfig,
    private look: 'boulder' | 'stalactite',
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
    for (const r of this.rocks.filter((q) => now >= q.lands)) this.land(r);
    return fresh;
  }

  /** The first lands near the kiwi, the others around it. */
  drop(n: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = i === 0 ? Math.random() * 60 : 90 + Math.random() * (this.cfg.nearKiwiPx - 90);
      const clamp = (v: number, max: number) => Math.min(max - 30, Math.max(30, v));
      this.one({ x: clamp(this.host.kiwi.x + Math.cos(a) * d, WORLD.width), y: clamp(this.host.kiwi.y + Math.sin(a) * d, WORLD.height) }, i * 110);
    }
  }

  private one(at: Vec2, later: number): void {
    const { host, cfg } = this;
    const { scene, now } = host;
    const lands = now + cfg.warnMs * host.difficulty.warn + later;
    const ring = scene.add.circle(at.x, at.y, cfg.radius, RING, 0.16).setStrokeStyle(3, RING, 0.85).setDepth(23);
    ring.setScale(0.15);
    scene.tweens.add({ targets: ring, scale: 1, duration: lands - now, ease: 'Sine.Out' });
    const stone = scene.add.image(at.x, at.y - 420, `falling-${this.look}`).setDepth(41).setAlpha(0);
    scene.tweens.add({ targets: stone, y: at.y, alpha: { from: 0.2, to: 1 }, delay: lands - now - 380, duration: 380, ease: 'Quad.In' });
    host.emit({ type: 'ring', id: idOf(ring), x: at.x, y: at.y, radius: cfg.radius, color: RING, grow: true, untilMs: lands });
    host.emit({ type: 'drop', x: at.x, y: at.y, look: this.look, landsAt: lands, radius: cfg.radius });
    this.rocks.push({ ...at, lands, ring, stone });
  }

  private land(r: Rock): void {
    const { host, cfg } = this;
    this.rocks = this.rocks.filter((q) => q !== r);
    host.emit({ type: 'ringEnd', id: idOf(r.ring) });
    host.scene.tweens.killTweensOf([r.ring, r.stone]);
    r.ring.destroy();
    r.stone.destroy();
    host.dust(r, cfg.radius);
    host.play('rockfall', r);
    host.shake(110, 0.005);
    for (const e of host.enemies()) if (!e.untargetable && Math.hypot(e.x - r.x, e.y - r.y) <= cfg.radius + e.stats.radius) host.hurtEnemy(e, cfg.enemyDamage);
    if (Math.hypot(host.kiwi.x - r.x, host.kiwi.y - r.y) <= cfg.radius + KIWI.radius * 0.6) host.hurtKiwi(cfg.damage);
  }
}
