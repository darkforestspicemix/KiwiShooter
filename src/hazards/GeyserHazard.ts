import type Phaser from 'phaser';
import { GEYSERS, KIWI, WORLD } from '../config/balance';
import type { Enemy } from '../entities/Enemy';
import { t } from '../i18n';
import { landingSpot, nextTurn, ventAt } from '../systems/hazards';
import type { Vec2 } from '../systems/movement';
import { idOf } from '../view/ids';
import type { MapDescription, TerrainView } from '../view/types';
import { Hazard, type Ground, type HazardHost } from './Hazard';

const G = GEYSERS;
const RING = 0x5fe8e0;
/** Nothing goes off before the player has had a look around. */
const QUIET_MS = 5000;

interface Vent extends Vec2 {
  /** Its place in the round. */
  offset: number;
  warnFrom: number;
  /** When it goes off next (or did, while it still runs). */
  at: number;
  heat: number;
  ring: Phaser.GameObjects.Arc | null;
  /** Whom this eruption has thrown already. */
  caught: Set<unknown>;
}

/** The Geyser Fields: vents that bubble, then throw everyone on them into the air; hot pools and mud to wade through. */
export class GeyserHazard extends Hazard {
  private vents: Vent[] = [];
  private pools: { x: number; y: number; r: number; kind: 'hot' | 'mud' }[] = [];
  private g: Phaser.GameObjects.Graphics;
  private open: (x: number, y: number) => boolean;

  constructor(host: HazardHost, ground: Ground) {
    super(host);
    this.open = (x, y) => x > 60 && y > 60 && x < WORLD.width - 60 && y < WORLD.height - 60 && ground.clear(x, y, -30);
    this.place(ground);
    const { scene } = host;
    const g = scene.add.graphics().setDepth(1);
    for (const p of this.pools) {
      const rims: [number, number][] = p.kind === 'hot' ? [[1.12, 0xd9702a], [1.02, 0xf2c230], [0.9, 0x4fb87a], [0.76, 0x2fb5c8], [0.42, 0x14789c]] : [[1.08, 0x7a5a40], [0.96, 0x9a7a60], [0.7, 0x8a6a52]];
      for (const [k, c] of rims) g.fillStyle(c, k > 1 ? 0.75 : 0.95).fillCircle(p.x, p.y, p.r * k);
    }
    for (const v of this.vents) scene.add.image(v.x, v.y, 'vent').setDepth(2);
    this.g = scene.add.graphics().setDepth(24);
  }

  private place({ rng, spawn, clear }: Ground): void {
    const point = (m: number) => ({ x: m + rng() * (WORLD.width - 2 * m), y: m + rng() * (WORLD.height - 2 * m) });
    const spots: Vec2[] = [];
    for (let i = 0; i < 1500 && spots.length < G.vents; i++) {
      const p = point(130);
      if (clear(p.x, p.y, -8) && Math.hypot(p.x - spawn.x, p.y - spawn.y) > 230 && spots.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > 340)) spots.push(p);
    }
    const turns = spots.map((_, i) => i).sort(() => rng() - 0.5);
    this.vents = spots.map((p, i) => ({ ...p, offset: (turns[i] / spots.length) * G.cycleMs, warnFrom: 0, at: 0, heat: 0, ring: null, caught: new Set() }));
    for (const v of this.vents) this.schedule(v, QUIET_MS);
    for (let i = 0; i < 1500 && this.pools.length < G.hotPools + G.mudPools; i++) {
      const p = { ...point(140), r: 55 + rng() * 38 };
      const apart = (q: Vec2, r: number) => Math.hypot(p.x - q.x, p.y - q.y) > p.r + r;
      if (clear(p.x, p.y, p.r - 45) && apart(spawn, 150) && spots.every((q) => apart(q, G.radius + 30)) && this.pools.every((q) => apart(q, q.r + 50))) this.pools.push({ ...p, kind: this.pools.length < G.hotPools ? 'hot' : 'mud' });
    }
  }

  private get warnMs(): number {
    return G.warnMs * this.host.difficulty.warn;
  }

  private schedule(v: Vent, after: number): void {
    v.at = nextTurn(after + this.warnMs, v.offset, G.cycleMs);
    v.warnFrom = v.at - this.warnMs;
  }

  describe(): Partial<MapDescription> {
    return { vents: this.vents.map(({ x, y }) => ({ x, y })), pools: this.pools };
  }

  view(): TerrainView {
    return { vents: this.vents.map((v) => v.heat) };
  }

  speedAt({ x, y }: Vec2): number {
    return this.pools.some((p) => Math.hypot(x - p.x, y - p.y) < p.r) ? G.poolSpeedMul : 1;
  }

  nearestVent(to: Vec2): Vec2 | null {
    return this.byDistance(to)[0] ?? null;
  }

  private byDistance(to: Vec2): Vent[] {
    const d = (v: Vent) => Math.hypot(v.x - to.x, v.y - to.y);
    return [...this.vents].sort((a, b) => d(a) - d(b));
  }

  wakeVents(n: number, ms: number): Vec2[] {
    const { now } = this.host;
    const woken = this.byDistance(this.host.kiwi).slice(0, n);
    for (const v of woken) {
      this.unring(v);
      v.warnFrom = now;
      v.at = now + ms;
    }
    return woken.map(({ x, y }) => ({ x, y }));
  }

  update(now: number): void {
    this.g.clear();
    for (const v of this.vents) {
      const { state, heat } = ventAt(now, v, G);
      v.heat = heat;
      if (state === 'warning' && !v.ring) this.warn(v);
      if (state === 'hot') {
        if (v.ring) this.erupt(v);
        this.throwAll(v, now);
      }
      if (state === 'over') this.schedule(v, now);
      this.draw(v, now, state === 'hot');
    }
  }

  private warn(v: Vent): void {
    const { host } = this;
    const { scene, now } = host;
    v.caught.clear();
    v.ring = scene.add.circle(v.x, v.y, G.radius, RING, 0.15).setStrokeStyle(3, RING, 0.9).setDepth(6);
    v.ring.setScale(0.2);
    scene.tweens.add({ targets: v.ring, scale: 1, duration: v.at - now, ease: 'Sine.Out' });
    host.emit({ type: 'ring', id: idOf(v.ring), x: v.x, y: v.y, radius: G.radius, color: RING, grow: true, untilMs: v.at });
    host.play('bubble', v, 0.8);
    if (Math.hypot(host.kiwi.x - v.x, host.kiwi.y - v.y) < 420) this.tell(t('Geysers!'), t('When one bubbles, step back and let the predators fly. Or take a ride'));
  }

  private unring(v: Vent): void {
    if (!v.ring) return;
    this.host.emit({ type: 'ringEnd', id: idOf(v.ring) });
    this.host.scene.tweens.killTweensOf(v.ring);
    v.ring.destroy();
    v.ring = null;
  }

  private erupt(v: Vent): void {
    this.unring(v);
    this.host.play('geyser', v);
    if (Math.hypot(this.host.kiwi.x - v.x, this.host.kiwi.y - v.y) < 500) this.host.shake(160, 0.004);
  }

  /** Whoever stands on it, or runs into it while it still goes. */
  private throwAll(v: Vent, now: number): void {
    const { host } = this;
    for (const e of host.enemies()) {
      if (e.untargetable || v.caught.has(e) || Math.hypot(e.x - v.x, e.y - v.y) > G.radius + e.stats.radius * 0.5) continue;
      v.caught.add(e);
      if (!e.ridesGeysers) host.hurtEnemy(e, G.enemyDamage);
      if (e.active) this.throwEnemy(e, v, now);
    }
    if (v.caught.has(host.kiwi) || Math.hypot(host.kiwi.x - v.x, host.kiwi.y - v.y) > G.radius + KIWI.radius * 0.4) return;
    v.caught.add(host.kiwi);
    const away = Math.atan2(host.kiwi.y - v.y, host.kiwi.x - v.x);
    host.tossKiwi(landingSpot(v, host.kiwiHeading() ?? away, G.kiwiThrowPx, this.open), G.kiwiFlightMs, G.damage);
  }

  private throwEnemy(e: Enemy, v: Vent, now: number): void {
    const [a, b] = G.throwPx;
    if (e.ridesGeysers) {
      const { kiwi } = this.host;
      const d = Math.hypot(kiwi.x - v.x, kiwi.y - v.y);
      if (d < G.ridePx) return e.launch(landingSpot(v, Math.atan2(kiwi.y - v.y, kiwi.x - v.x), Math.max(a, d - 30), this.open), G.flightMs, 0, now);
    }
    const away = Math.atan2(e.y - v.y, e.x - v.x) + (Math.random() - 0.5) * 1.2;
    e.launch(landingSpot(v, away, a + Math.random() * (b - a), this.open), G.flightMs, G.dazeMs, now);
  }

  /** The 2D view: bubbles, then a column of water seen from above. */
  private draw(v: Vent, now: number, hot: boolean): void {
    if (!v.heat) return;
    const { g } = this;
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4 + Math.floor(now / 160 + i * 0.37) * 1.9;
      const k = ((now / 160 + i * 0.37) % 1) * v.heat;
      g.fillStyle(0xe8fbff, 0.8 * (1 - k * 0.6)).fillCircle(v.x + Math.cos(a) * 26 * v.heat, v.y + Math.sin(a) * 26 * v.heat, 2 + 6 * k);
    }
    if (!hot) return;
    const p = 1 + 0.1 * Math.sin(now / 35);
    for (const [r, c, al] of [[G.radius, 0xbfeef5, 0.4], [G.radius * 0.72, 0xe2fbff, 0.65], [G.radius * 0.4, 0xffffff, 0.95]] as const) g.fillStyle(c, al).fillCircle(v.x, v.y, r * p);
  }
}
