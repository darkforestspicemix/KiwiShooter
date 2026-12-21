import type { Vec2 } from './movement';

export interface SpawnArea {
  width: number;
  height: number;
  margin: number;
}

/**
 * Picks a random point in the area that is at least `minDistance` from `avoid`
 * and passes `isFree`. Returns null if no point is found within `attempts`.
 */
export function pickSpawnPoint(
  rng: () => number,
  area: SpawnArea,
  avoid: Vec2,
  minDistance: number,
  isFree: (p: Vec2) => boolean,
  attempts = 30,
): Vec2 | null {
  for (let i = 0; i < attempts; i++) {
    const p = {
      x: area.margin + rng() * (area.width - area.margin * 2),
      y: area.margin + rng() * (area.height - area.margin * 2),
    };
    if (Math.hypot(p.x - avoid.x, p.y - avoid.y) < minDistance) continue;
    if (!isFree(p)) continue;
    return p;
  }
  return null;
}
