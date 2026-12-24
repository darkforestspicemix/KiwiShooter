import type Phaser from 'phaser';
import { AUTUMN as A, KIWI, WORLD } from '../config/balance';
import type { Enemy } from '../entities/Enemy';
import { t } from '../i18n';
import type { Vec2 } from '../systems/movement';
import type { MapDescription, TerrainView } from '../view/types';
import { Hazard, type Ground, type HazardHost } from './Hazard';

interface Pile extends Vec2 {
  /** null: standing. Otherwise when the wind has blown it together again. */
  backAt: number | null;
  guest: Enemy | null;
  since: number;
  /** Its guest has noticed the kiwi and jumps out then. */
  jumpAt: number;
  img: Phaser.GameObjects.Image;
}

/**
 * The Autumn Forest: some predators wait in the leaf piles. A pile with a guest rustles now and then, and shakes before
 * the guest jumps out. Blow it apart first, with a shot or a blast, and the guest is the one caught by surprise.
 */
export class AutumnHazard extends Hazard {
  private piles: Pile[] = [];

  constructor(host: HazardHost, { rng, spawn, clear }: Ground) {
    super(host);
    for (let tries = 0; tries < 700 && this.piles.length < A.piles; tries++) {
      const p = { x: 90 + rng() * (WORLD.width - 180), y: 90 + rng() * (WORLD.height - 180) };
      if (!clear(p.x, p.y, -10) || Math.hypot(p.x - spawn.x, p.y - spawn.y) < 210 || this.piles.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 210)) continue;
      this.piles.push({ ...p, backAt: null, guest: null, since: 0, jumpAt: 0, img: host.scene.add.image(p.x, p.y, 'leaf-pile').setDepth(9.5) });
    }
  }

  describe(): Partial<MapDescription> {
    return { piles: this.piles.map(({ x, y }) => ({ x, y, r: A.pileRadius })) };
  }

  view(): TerrainView {
    const { now } = this.host;
    return { piles: this.piles.map((p) => ({ up: p.backAt === null, shake: this.shake(p, now) })) };
  }

  /** 0 still, 1 about to burst. */
  private shake(p: Pile, now: number): number {
    if (!p.guest) return 0;
    if (p.jumpAt) return 1;
    return (now - p.since) % 2100 < 420 ? 0.35 : 0; // a rustle for those who look
  }

  onArrival(e: Enemy, called: boolean): void {
    const { host } = this;
    if (host.guarding || e.flies || (!called && Math.random() > (e.kind === 'weasel' ? A.weaselHideChance : A.hideChance))) return;
    const free = this.free.filter((p) => Math.hypot(p.x - host.kiwi.x, p.y - host.kiwi.y) > A.minHideFromKiwi);
    if (!free.length) return;
    // Near enough to the kiwi to matter.
    free.sort((a, b) => Math.hypot(a.x - host.kiwi.x, a.y - host.kiwi.y) - Math.hypot(b.x - host.kiwi.x, b.y - host.kiwi.y));
    this.settle(free[Math.floor(Math.random() * Math.min(5, free.length))], e);
  }

  private get free(): Pile[] {
    return this.piles.filter((p) => p.backAt === null && !p.guest);
  }

  /** Not one the kiwi stands next to. */
  hideout(near: Vec2, px: number): Vec2 | null {
    const { kiwi } = this.host;
    const d = (p: Vec2) => Math.hypot(p.x - near.x, p.y - near.y);
    const p = this.free.filter((q) => d(q) < px && Math.hypot(q.x - kiwi.x, q.y - kiwi.y) > A.noticePx * 1.2).sort((a, b) => d(a) - d(b))[0];
    return p ? { x: p.x, y: p.y } : null;
  }

  takeIn(e: Enemy): boolean {
    const p = this.free.find((q) => Math.hypot(q.x - e.x, q.y - e.y) < A.pileRadius);
    if (!p) return false;
    this.settle(p, e);
    this.host.play('rustle', p);
    return true;
  }

  private settle(p: Pile, e: Enemy): void {
    p.guest = e;
    p.since = this.host.now;
    p.jumpAt = 0;
    e.stow(p.x, p.y);
  }

  onBlast(at: Vec2, radius: number): void {
    for (const p of this.piles) if (p.backAt === null && Math.hypot(p.x - at.x, p.y - at.y) <= radius + A.pileRadius) this.burst(p, true);
  }

  update(now: number): void {
    const { host } = this;
    const stir = A.stirMs * host.difficulty.warn;
    for (const p of this.piles) {
      const d = Math.hypot(p.x - host.kiwi.x, p.y - host.kiwi.y);
      if (p.backAt !== null) {
        if (now < p.backAt || d < 220) continue;
        p.backAt = null;
        p.img.setVisible(true).setScale(0);
        host.scene.tweens.add({ targets: p.img, scale: 1, duration: 500, ease: 'Back.Out' });
      }
      if (p.guest && (!p.guest.active || !p.guest.stowed)) p.guest = null; // the wave ended without it
      if (p.guest) {
        if (!p.jumpAt && (d < A.noticePx || now - p.since > A.maxHideMs)) {
          p.jumpAt = now + stir;
          host.play('rustle', p);
          if (d < A.noticePx) this.tell(t('Someone is in the leaves!'), t('Shoot the pile first and they are caught by surprise'));
        }
        if (p.jumpAt && now >= p.jumpAt) this.burst(p, false);
      } else if (d < A.pileRadius * 0.6 + KIWI.radius) this.burst(p, false); // kicking through the leaves
      if (p.backAt === null && host.shots().some((s) => Math.hypot(s.x - p.x, s.y - p.y) < A.pileRadius)) this.burst(p, true);
      p.img.setAngle(p.guest ? Math.sin(now / 28) * 5 * this.shake(p, now) : 0);
    }
  }

  private burst(p: Pile, surprise: boolean): void {
    const { host } = this;
    p.backAt = host.now + A.regrowMs;
    p.img.setVisible(false);
    host.emit({ type: 'leaves', x: p.x, y: p.y, n: 26 });
    this.scatter2d(p);
    host.play('leaves', p);
    const e = p.guest;
    p.guest = null;
    if (!e?.active || !e.stowed) return;
    e.unstow();
    if (surprise) e.daze(A.dazeMs, host.now);
  }

  private scatter2d(p: Vec2): void {
    const { scene } = this.host;
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2;
      const leaf = scene.add.image(p.x, p.y, 'leaf').setDepth(27).setRotation(a);
      scene.tweens.add({ targets: leaf, x: p.x + Math.cos(a) * (50 + Math.random() * 60), y: p.y + Math.sin(a) * (50 + Math.random() * 60), angle: 360, alpha: 0, duration: 650, ease: 'Cubic.Out', onComplete: () => leaf.destroy() });
    }
  }
}
