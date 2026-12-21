import type { Vec2 } from './movement';

/**
 * Steering offset for getting round obstacles. Add offset() to the direct heading.
 * - Pressed against an obstacle: slide sideways for `holdMs`.
 * - Blocked again right after: keep sliding the same way while that is making progress
 *   (a long log just takes a few slides)...
 * - ...but switch sides when a slide barely moved (boxed into a pocket), or at once when the
 *   slide runs into the edge of the map.
 * Phaser-free and time-driven, so it can be tested.
 */
export class Detour {
  side = 1;
  private until = -1e9; // 'last slide ended long ago': the first bump is a fresh obstacle
  private lastBlockedAt = -1e9;
  private lastFlipAt = -1e9;
  private slideFrom: Vec2 = { x: 0, y: 0 };

  constructor(
    private holdMs = 500,
    private sweep = Math.PI * 0.45,
    private minProgressPx = 12,
    private rng: () => number = Math.random,
  ) {}

  reset(): void {
    this.until = -1e9;
    this.lastBlockedAt = -1e9;
    this.lastFlipAt = -1e9;
  }

  /** Call when the body is pushing against an obstacle this frame. */
  blocked(now: number): void {
    this.lastBlockedAt = now;
  }

  offset(now: number, pos: Vec2, atMapEdge: boolean): number {
    const sliding = now < this.until;
    if (sliding && atMapEdge && now - this.lastFlipAt > this.holdMs) {
      this.flip(now, pos);
    } else if (!sliding && now - this.lastBlockedAt < 120) {
      if (now - this.until > 1500) {
        this.side = this.rng() < 0.5 ? 1 : -1; // fresh obstacle: pick a side
      } else if (Math.hypot(pos.x - this.slideFrom.x, pos.y - this.slideFrom.y) < this.minProgressPx) {
        this.side = -this.side; // that slide went nowhere: try the other way
        this.lastFlipAt = now;
      }
      this.slideFrom = { ...pos };
      this.until = now + this.holdMs;
    }
    return now < this.until ? this.side * this.sweep : 0;
  }

  private flip(now: number, pos: Vec2): void {
    this.side = -this.side;
    this.lastFlipAt = now;
    this.slideFrom = { ...pos };
    this.until = now + this.holdMs;
  }
}
