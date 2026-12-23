import type Phaser from 'phaser';
import { KIWI, WALLABY } from '../config/balance';
import { evenGaps, waveHits } from '../systems/hazards';
import type { Vec2 } from '../systems/movement';
import { idOf } from '../view/ids';
import type { RingWaveView } from '../view/types';

const W = WALLABY;

/** Rings of water rolling out from the Wallaby's stomp. Walk through a gap, or dodge through. */
export class RingWaves {
  private rings: { at: Vec2; r: number; gaps: number[] }[] = [];
  private g: Phaser.GameObjects.Graphics;

  constructor(
    scene: Phaser.Scene,
    private kiwi: Vec2,
    private hurt: (damage: number) => void,
  ) {
    this.g = scene.add.graphics().setDepth(7);
  }

  /** One gap is near where the kiwi stands: there is always a way out within reach. */
  add(x: number, y: number): void {
    const toKiwi = Math.atan2(this.kiwi.y - y, this.kiwi.x - x);
    const aside = (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.35);
    this.rings.push({ at: { x, y }, r: 30, gaps: evenGaps(toKiwi + aside, W.ringGaps) });
  }

  update(dtMs: number): void {
    this.g.clear();
    for (const w of this.rings) {
      w.r += (W.ringSpeed * dtMs) / 1000;
      if (waveHits(this.kiwi, w.at, w.r, w.gaps, W.ringGap, W.ringWidth / 2 + KIWI.radius * 0.6)) this.hurt(W.ringDamage);
      const half = W.ringGap / 2;
      w.gaps.forEach((a, i) => {
        const next = w.gaps[(i + 1) % w.gaps.length] + (i + 1 === w.gaps.length ? Math.PI * 2 : 0);
        for (const [width, color, alpha] of [[W.ringWidth, 0x2f8fc3, 0.75], [W.ringWidth * 0.35, 0xe8fbff, 0.9]] as const)
          this.g.lineStyle(width, color, alpha * this.fade(w.r)).beginPath().arc(w.at.x, w.at.y, w.r, a + half, next - half).strokePath();
      });
    }
    this.rings = this.rings.filter((w) => w.r < W.ringRange);
  }

  private fade(r: number): number {
    return Math.min(1, (W.ringRange - r) / 90);
  }

  views(): RingWaveView[] {
    return this.rings.map((w) => ({ id: idOf(w), x: w.at.x, y: w.at.y, r: w.r, gaps: w.gaps, gap: W.ringGap, alpha: this.fade(w.r) }));
  }
}
