import { SWAMP, WORLD } from '../config/balance';
import type { Enemy } from '../entities/Enemy';
import { Leech } from '../entities/Leech';
import { t } from '../i18n';
import type { Vec2 } from '../systems/movement';
import type { MapDescription, TerrainView } from '../view/types';
import { Hazard, type Ground, type HazardHost } from './Hazard';

const S = SWAMP;

/** The Swamp: bog that holds back everyone who wasn't born in it, and that leeches climb out of. */
export class SwampHazard extends Hazard {
  private bogs: { x: number; y: number; r: number; kind: 'bog' }[] = [];

  constructor(host: HazardHost, ground: Ground) {
    super(host);
    this.bogs = pools(ground, S.bogs, S.minRadius, S.maxRadius).map((p) => ({ ...p, kind: 'bog' }));
    const g = host.scene.add.graphics().setDepth(1);
    for (const p of this.bogs) {
      for (const [k, c, a] of [[1.12, 0x2c3a1c, 0.7], [1, 0x33401c, 1], [0.86, 0x26331a, 1], [0.55, 0x1a2614, 1]] as const) g.fillStyle(c, a).fillCircle(p.x, p.y, p.r * k);
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4 + p.x;
        g.fillStyle(i % 3 ? 0x6f9a3a : 0x8fb84a, 0.9).fillEllipse(p.x + Math.cos(a) * p.r * (0.35 + 0.08 * i), p.y + Math.sin(a) * p.r * (0.35 + 0.08 * i), 15, 11);
      }
    }
  }

  describe(): Partial<MapDescription> {
    return { pools: this.bogs };
  }

  view(): TerrainView {
    return {};
  }

  speedAt({ x, y }: Vec2): number {
    return this.bogs.some((p) => Math.hypot(x - p.x, y - p.y) < p.r) ? S.speedMul : 1;
  }

  update(): void {
    if (this.speedAt(this.host.kiwi) < 1) this.tell(t('Deep bog!'), t('It slows you down, but nothing that lives here. Fight on dry ground'));
  }

  /** Leeches don't walk in from the edge of the map: they were here all along. */
  onArrival(e: Enemy, called: boolean): void {
    if (!(e instanceof Leech) || called) return;
    const { kiwi, now } = this.host;
    const d = (p: Vec2) => Math.hypot(p.x - kiwi.x, p.y - kiwi.y);
    const near = this.bogs.filter((p) => d(p) - p.r > S.leechFromKiwi && d(p) < S.leechPx).sort((a, b) => d(a) - d(b));
    // The whole pack comes out of the same one or two.
    const bog = near[Math.floor(now / 1500) % Math.min(2, near.length || 1)];
    if (!bog) return;
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * bog.r * 0.7;
    e.surfaceAt(bog.x + Math.cos(a) * r, bog.y + Math.sin(a) * r, now);
    this.host.play('bubble', bog, 0.5);
  }
}

/** Room for round pools between the trees and rocks, away from where the kiwi starts and from one another. */
export function pools({ rng, spawn, clear }: Ground, count: number, min: number, max: number): { x: number; y: number; r: number }[] {
  const out: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i < 2500 && out.length < count; i++) {
    const p = { x: 130 + rng() * (WORLD.width - 260), y: 130 + rng() * (WORLD.height - 260), r: min + rng() * (max - min) * (i < 900 ? 1 : 0.4) };
    const apart = (q: Vec2, r: number) => Math.hypot(p.x - q.x, p.y - q.y) > p.r + r;
    if (clear(p.x, p.y, p.r - 50) && apart(spawn, 150) && out.every((q) => apart(q, q.r + 46))) out.push(p);
  }
  return out;
}
