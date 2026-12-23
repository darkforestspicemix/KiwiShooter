import { FIORD, WORLD } from '../config/balance';
import { t } from '../i18n';
import type { Vec2 } from '../systems/movement';
import type { MapDescription, TerrainView } from '../view/types';
import { Hazard, type Ground, type HazardHost } from './Hazard';
import { RockFall, type Spot } from './RockFall';

const F = FIORD;

interface Puddle extends Vec2 {
  r: number;
}

/** Lightning. In a puddle it reaches everyone who stands in the water, and harder. */
class Lightning extends RockFall {
  protected readonly color = 0xffe04a; // yellow shows up on wet ground and on water

  constructor(
    host: HazardHost,
    private puddles: readonly Puddle[],
  ) {
    super(host, F.bolts, null);
  }

  protected aim(at: Vec2): Spot {
    const near = this.puddles.filter((p) => Math.hypot(p.x - at.x, p.y - at.y) < F.puddlePullPx && !this.pending.some((q) => q.x === p.x && q.y === p.y));
    const p = Math.random() < F.puddleChance && near[Math.floor(Math.random() * near.length)];
    return p ? { x: p.x, y: p.y, r: p.r, mul: F.puddleMul } : super.aim(at);
  }

  protected strike(s: Spot): void {
    const { host } = this;
    const wet = s.mul > 1;
    host.emit({ type: 'bolt', x: s.x, y: s.y, radius: s.r, puddle: wet });
    host.play('thunder', s);
    host.shake(130, 0.006);
    const flash = host.scene.add.circle(s.x, s.y, s.r, 0xeaf0ff, 0.95).setDepth(24);
    host.scene.tweens.add({ targets: flash, alpha: 0, duration: wet ? 520 : 240, onComplete: () => flash.destroy() });
    const bolt = host.scene.add.image(s.x, s.y, 'bolt').setOrigin(0.5, 1).setDepth(41);
    host.scene.tweens.add({ targets: bolt, alpha: { from: 1, to: 0 }, duration: 260, ease: 'Stepped', easeParams: [4], onComplete: () => bolt.destroy() });
  }

  protected spares(e: Parameters<RockFall['afterHit']>[0]): boolean {
    return e.livewire;
  }

  protected afterHit(e: Parameters<RockFall['afterHit']>[0], s: Spot): void {
    if (s.mul > 1 || e.livewire) e.shock(F.dazeMs, this.host.now);
  }
}

/** The Stormy Fiord: rain, puddles, and lightning that marks where it will strike. */
export class FiordHazard extends Hazard {
  private puddles: Puddle[] = [];
  private bolts: Lightning;

  constructor(host: HazardHost, { rng, spawn, clear }: Ground) {
    super(host);
    for (let i = 0; i < 1500 && this.puddles.length < F.puddles; i++) {
      const p = { x: 130 + rng() * (WORLD.width - 260), y: 150 + rng() * (WORLD.height - 280), r: 62 + rng() * 40 };
      const apart = (q: Vec2, r: number) => Math.hypot(p.x - q.x, p.y - q.y) > p.r + r;
      if (clear(p.x, p.y, p.r - 58) && apart(spawn, 90) && this.puddles.every((q) => apart(q, q.r + 70))) this.puddles.push(p);
    }
    const g = host.scene.add.graphics().setDepth(1);
    for (const p of this.puddles) {
      g.fillStyle(0x20302c, 0.7).fillCircle(p.x, p.y, p.r * 1.06);
      g.fillStyle(0x4f7588, 0.9).fillCircle(p.x, p.y, p.r);
      g.fillStyle(0xa9cbd8, 0.45).fillEllipse(p.x - p.r * 0.25, p.y - p.r * 0.3, p.r * 0.8, p.r * 0.3);
    }
    this.bolts = new Lightning(host, this.puddles);
  }

  describe(): Partial<MapDescription> {
    return { pools: this.puddles.map((p) => ({ ...p, kind: 'puddle' as const })) };
  }

  view(): TerrainView {
    return {};
  }

  water(): readonly Puddle[] {
    return this.puddles;
  }

  dropRocks(n: number): void {
    this.bolts.drop(n);
  }

  update(now: number): void {
    if (this.bolts.update(now)) {
      this.tell(t('Lightning!'), t('Get out of the circles, and out of the puddles: water carries it'));
      this.host.play('rumble', undefined, 0.6);
    }
  }
}
