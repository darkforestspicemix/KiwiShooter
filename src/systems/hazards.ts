import type { Vec2 } from './movement';

/** Maths for what the maps throw at you. Phaser-free, so it can be tested. */

export type CrackState = 'cold' | 'warning' | 'hot' | 'cooling';

export interface CrackTimes {
  cycleMs: number;
  warnMs: number;
  hotMs: number;
  coolMs: number;
}

/** Where a crack is in its round, `t` ms after the start of one. It starts cold; the glow comes at the end. */
export function crackAt(t: number, c: CrackTimes): { state: CrackState; heat: number } {
  let into = (((t % c.cycleMs) + c.cycleMs) % c.cycleMs) - (c.cycleMs - c.warnMs - c.hotMs - c.coolMs);
  if (into < 0) return { state: 'cold', heat: 0 };
  if (into < c.warnMs) return { state: 'warning', heat: 0.12 + 0.38 * (into / c.warnMs) };
  into -= c.warnMs;
  if (into < c.hotMs) return { state: 'hot', heat: 1 };
  into -= c.hotMs;
  return { state: 'cooling', heat: 0.5 * (1 - into / c.coolMs) };
}

/** Distance from a point to a line through several points. */
export function distanceToPath(p: Vec2, path: readonly Vec2[]): number {
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const dx = path[i].x - a.x;
    const dy = path[i].y - a.y;
    const k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(p.x - a.x - dx * k, p.y - a.y - dy * k));
  }
  return best;
}

/** The next enemies a spark jumps to: always the nearest one not hit yet, no further than `range`. */
export function sparkChain<T extends Vec2>(from: T, others: readonly T[], jumps: number, range: number): T[] {
  const out: T[] = [];
  let at = from;
  for (let i = 0; i < jumps; i++) {
    let next: T | null = null;
    let near = range;
    for (const o of others) {
      if (o === from || out.includes(o)) continue;
      const d = Math.hypot(o.x - at.x, o.y - at.y);
      if (d <= near) [near, next] = [d, o];
    }
    if (!next) break;
    out.push(next);
    at = next;
  }
  return out;
}

/** Angles of a fan of `n` around `aim`. Odd volleys are shifted by half a gap, so the way through moves. */
export function fanAngles(aim: number, n: number, arc: number, volley: number): number[] {
  const gap = arc / Math.max(1, n - 1);
  const shift = volley % 2 ? gap / 2 : 0;
  return Array.from({ length: volley % 2 ? n - 1 : n }, (_, i) => aim - arc / 2 + shift + i * gap);
}

export interface VentTimes {
  hotMs: number;
  coolMs: number;
}

/** A geyser between the first bubble (`warnFrom`) and quiet water again; it goes off at `at`. */
export function ventAt(now: number, v: { warnFrom: number; at: number }, c: VentTimes): { state: 'quiet' | 'warning' | 'hot' | 'cooling' | 'over'; heat: number } {
  if (now < v.warnFrom) return { state: 'quiet', heat: 0 };
  if (now < v.at) return { state: 'warning', heat: 0.12 + 0.38 * ((now - v.warnFrom) / (v.at - v.warnFrom)) };
  if (now < v.at + c.hotMs) return { state: 'hot', heat: 1 };
  const cooled = (now - v.at - c.hotMs) / c.coolMs;
  return cooled < 1 ? { state: 'cooling', heat: 0.5 * (1 - cooled) } : { state: 'over', heat: 0 };
}

/** The first turn at or after `after` for something that happens once per cycle. */
export function nextTurn(after: number, offset: number, cycleMs: number): number {
  return offset + Math.ceil((after - offset) / cycleMs) * cycleMs;
}

/** Where someone thrown from `from` comes down: as near to `px` along `angle` as there is room. */
export function landingSpot(from: Vec2, angle: number, px: number, open: (x: number, y: number) => boolean): Vec2 {
  for (const d of [px, px * 0.75, px * 0.5])
    for (const turn of [0, 0.5, -0.5, 1, -1, 1.7, -1.7, Math.PI]) {
      const p = { x: from.x + Math.cos(angle + turn) * d, y: from.y + Math.sin(angle + turn) * d };
      if (open(p.x, p.y)) return p;
    }
  return { x: from.x, y: from.y };
}

/** `n` directions evenly round the circle, starting with `first`. */
export function evenGaps(first: number, n: number): number[] {
  return Array.from({ length: n }, (_, i) => first + (i / n) * Math.PI * 2);
}

/** Is `p` in the water of a ring wave, and not in one of its gaps? */
export function waveHits(p: Vec2, centre: Vec2, r: number, gaps: readonly number[], gap: number, reach: number): boolean {
  if (Math.abs(Math.hypot(p.x - centre.x, p.y - centre.y) - r) > reach) return false;
  const a = Math.atan2(p.y - centre.y, p.x - centre.x);
  return !gaps.some((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < gap / 2);
}

export interface StormTimes {
  warnMs: number;
  blowMs: number;
  fadeMs: number;
}

/** A sandstorm, `t` ms after it began to gather: how hard it blows, 0 to 1. */
export function stormAt(t: number, c: StormTimes, warnMul = 1): { state: 'calm' | 'warning' | 'blowing' | 'over'; level: number } {
  if (t < 0) return { state: 'calm', level: 0 };
  const warn = c.warnMs * warnMul;
  if (t < warn) return { state: 'warning', level: 0.15 * (t / warn) };
  const into = t - warn;
  if (into < c.blowMs) return { state: 'blowing', level: Math.min(1, 0.15 + into / c.fadeMs, (c.blowMs - into) / c.fadeMs) };
  return { state: 'over', level: 0 };
}
