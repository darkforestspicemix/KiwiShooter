import type Phaser from 'phaser';
import { KIWI, VOLCANO, WORLD } from '../config/balance';
import type { Enemy } from '../entities/Enemy';
import { t } from '../i18n';
import { crackAt, distanceToPath } from '../systems/hazards';
import type { Vec2 } from '../systems/movement';
import type { MapDescription, TerrainView } from '../view/types';
import { Hazard, type Ground, type HazardHost } from './Hazard';
import { RockFall } from './RockFall';

const V = VOLCANO;
/** Fire in its horns: lava is home to it. */
const FIREPROOF = 'goat';

/** The Volcano: cracks that glow, fill with lava and cool, each in its turn, and rocks thrown up by the crater. */
export class VolcanoHazard extends Hazard {
  private cracks: { path: Vec2[]; from: number; heat: number; hot: boolean }[] = [];
  private g: Phaser.GameObjects.Graphics;
  private rocks: RockFall;
  private burntAt = -1e9;
  private burnt = new WeakMap<Enemy, number>();

  constructor(host: HazardHost, ground: Ground) {
    super(host);
    this.g = host.scene.add.graphics().setDepth(2);
    this.rocks = new RockFall(host, V.rocks, 'boulder');
    this.place(ground);
  }

  private place({ rng, spawn, clear }: Ground): void {
    const inside = (p: Vec2) => p.x > 90 && p.y > 90 && p.x < WORLD.width - 90 && p.y < WORLD.height - 90;
    for (let tries = 0; tries < 900 && this.cracks.length < V.cracks; tries++) {
      let a = rng() * Math.PI * 2;
      const path: Vec2[] = [{ x: 90 + rng() * (WORLD.width - 180), y: 90 + rng() * (WORLD.height - 180) }];
      for (let i = 0; i < V.crackSteps; i++) {
        const p = path[i];
        path.push({ x: p.x + Math.cos(a) * V.crackStepPx, y: p.y + Math.sin(a) * V.crackStepPx });
        a += (rng() - 0.5) * 1.3;
      }
      const fits = path.every((p) => inside(p) && clear(p.x, p.y, -28)) && distanceToPath(spawn, path) > 190 && this.cracks.every((c) => path.every((p) => distanceToPath(p, c.path) > 170));
      if (fits) this.cracks.push({ path, from: 0, heat: 0, hot: false });
    }
    // One after another round the clock, neighbours in no particular order.
    const turns = this.cracks.map((_, i) => i).sort(() => rng() - 0.5);
    this.cracks.forEach((c, i) => (c.from = (turns[i] / this.cracks.length) * V.cycleMs));
  }

  describe(): Partial<MapDescription> {
    return { cracks: this.cracks.map((c) => ({ path: c.path, width: V.crackWidth })) };
  }

  view(): TerrainView {
    return { heat: this.cracks.map((c) => c.heat) };
  }

  dropRocks(n: number): void {
    this.host.shake(500, 0.006);
    this.rocks.drop(n);
  }

  update(now: number): void {
    const { host } = this;
    // The first glow comes a little into the first wave.
    const times = { ...V, warnMs: V.warnMs * host.difficulty.warn };
    for (const c of this.cracks) {
      const { state, heat } = crackAt(now - 3000 + c.from, times);
      c.heat = now < 4000 ? 0 : heat;
      const hot = state === 'hot' && now >= 4000 + times.warnMs;
      if (hot && !c.hot) {
        const mid = c.path[2];
        host.play('lava', mid);
        if (distanceToPath(host.kiwi, c.path) < 420) this.tell(t('The ground is cracking!'), t('Step off the glowing cracks before the lava comes'));
      }
      c.hot = hot;
    }
    this.burn(now);
    if (this.rocks.update(now)) {
      host.shake(420, 0.004); // the crater rumbles
      host.play('rumble');
    }
    this.draw(now);
  }

  private burn(now: number): void {
    const { host } = this;
    const hot = this.cracks.filter((c) => c.hot);
    const reach = V.crackWidth / 2;
    if (now - this.burntAt >= V.everyMs && hot.some((c) => distanceToPath(host.kiwi, c.path) < reach + KIWI.radius * 0.3)) {
      this.burntAt = now;
      host.hurtKiwi(V.damage);
    }
    for (const e of hot.length ? host.enemies() : []) {
      if (e.untargetable || e.kind === FIREPROOF || now - (this.burnt.get(e) ?? -1e9) < V.everyMs) continue;
      if (!hot.some((c) => distanceToPath(e, c.path) < reach + e.stats.radius * 0.4)) continue;
      this.burnt.set(e, now);
      host.hurtEnemy(e, V.enemyDamage);
    }
  }

  /** The 2D view's cracks. */
  private draw(now: number): void {
    const { g } = this;
    g.clear();
    const line = (path: Vec2[], width: number, color: number, alpha: number) => {
      g.lineStyle(width, color, alpha).beginPath().moveTo(path[0].x, path[0].y);
      for (const p of path.slice(1)) g.lineTo(p.x, p.y);
      g.strokePath();
      for (const p of path) g.fillStyle(color, alpha).fillCircle(p.x, p.y, width / 2);
    };
    for (const c of this.cracks) {
      line(c.path, 12, 0x120c0b, 1);
      if (!c.heat) continue;
      const pulse = c.hot ? 1 : 0.75 + 0.25 * Math.sin(now / 90);
      line(c.path, V.crackWidth * (c.hot ? 1 : c.heat), 0xe0400c, Math.min(1, c.heat * 1.4) * pulse);
      line(c.path, V.crackWidth * 0.45 * (c.hot ? 1 : c.heat), 0xffc23a, Math.min(1, c.heat * 1.2) * pulse);
    }
  }
}
