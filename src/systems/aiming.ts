import type { Vec2 } from './movement';

/**
 * Angles for each pellet. Several pellets fan evenly across `spreadRad`;
 * a single pellet gets random jitter within it.
 */
export function pelletAngles(base: number, pellets: number, spreadRad: number, rng: () => number): number[] {
  if (pellets <= 0) return [];
  if (pellets === 1) return [base + (rng() - 0.5) * spreadRad];
  const out: number[] = [];
  for (let i = 0; i < pellets; i++) out.push(base - spreadRad / 2 + (spreadRad * i) / (pellets - 1));
  return out;
}

/** Moves `target` along the line from `origin` so its distance is within [min, max]. */
export function clampToRange(origin: Vec2, target: Vec2, min: number, max: number): Vec2 {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const d = Math.hypot(dx, dy);
  if (d === 0) return { x: origin.x + min, y: origin.y }; // aiming at yourself: lob just ahead
  const clamped = Math.min(max, Math.max(min, d));
  return { x: origin.x + (dx / d) * clamped, y: origin.y + (dy / d) * clamped };
}

/** Indices of points within `radius` of `centre` (edge inclusive). */
export function withinRadius(points: Vec2[], centre: Vec2, radius: number): number[] {
  const r2 = radius * radius;
  const out: number[] = [];
  points.forEach((p, i) => {
    const dx = p.x - centre.x;
    const dy = p.y - centre.y;
    if (dx * dx + dy * dy <= r2) out.push(i);
  });
  return out;
}

/** Next slot index when cycling with the mouse wheel. */
export function cycleSlot(current: number, direction: number, count: number): number {
  if (count <= 0) return 0;
  const step = direction > 0 ? 1 : direction < 0 ? -1 : 0;
  return (((current + step) % count) + count) % count;
}

/** Turns `current` toward `desired` (radians) by at most `maxTurn`, taking the short way round. */
export function steerToward(current: number, desired: number, maxTurn: number): number {
  let diff = desired - current;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff)); // wrap to [-PI, PI]
  if (Math.abs(diff) <= maxTurn) return desired;
  return current + Math.sign(diff) * maxTurn;
}
