/** Placement and wave maths for 3D scenery. Three-free, so they can be tested. */

export interface Blocker {
  x: number;
  z: number;
  r: number;
}

/**
 * Up to `n` points inside the rectangle, at least `gap` from each other and from every blocker
 * (plus its radius), and outside `keepClear` (e.g. the spawn point). Deterministic for a given rng.
 */
export function scatter(
  n: number,
  rng: () => number,
  area: { x0: number; z0: number; x1: number; z1: number },
  blockers: Blocker[],
  gap: number,
  keepClear?: Blocker,
): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  for (let tries = 0; out.length < n && tries < n * 30; tries++) {
    const p = { x: area.x0 + rng() * (area.x1 - area.x0), z: area.z0 + rng() * (area.z1 - area.z0) };
    if (keepClear && Math.hypot(p.x - keepClear.x, p.z - keepClear.z) < keepClear.r) continue;
    if (blockers.some((b) => Math.hypot(p.x - b.x, p.z - b.z) < b.r + gap)) continue;
    if (out.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < gap)) continue;
    out.push(p);
  }
  return out;
}

/** Points in a band around the outside of the arena (for edge trees, dunes...). */
export function ring(
  rng: () => number,
  width: number,
  height: number,
  inner: number,
  outer: number,
  spacing: number,
  sides: { north: boolean; south: boolean; west: boolean; east: boolean } = { north: true, south: true, west: true, east: true },
): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  const band = () => inner + rng() * (outer - inner);
  for (let x = -outer; x <= width + outer; x += spacing) {
    if (sides.north) out.push({ x: x + (rng() - 0.5) * spacing, z: -band() });
    if (sides.south) out.push({ x: x + (rng() - 0.5) * spacing, z: height + band() });
  }
  for (let z = 0; z <= height; z += spacing) {
    if (sides.west) out.push({ x: -band(), z: z + (rng() - 0.5) * spacing });
    if (sides.east) out.push({ x: width + band(), z: z + (rng() - 0.5) * spacing });
  }
  return out;
}

/** Height of the water surface: two crossing swells. Bounded by `amp`. */
export function waveHeight(x: number, z: number, t: number, amp = 0.12): number {
  return (amp / 2) * (Math.sin(x * 0.35 + t * 0.0016) + Math.sin(z * 0.55 - t * 0.0021));
}
