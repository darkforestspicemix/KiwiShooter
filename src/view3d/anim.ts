/** Small animation helpers for the 3D characters. Three-free, so they can be tested. */

/** Advances a walk cycle: faster movement, faster steps. Returns the new phase (radians). */
export function walkPhase(phase: number, speedUnitsPerSec: number, dtMs: number, stride = 1.6): number {
  return phase + (speedUnitsPerSec / stride) * Math.PI * (dtMs / 1000);
}

/** 0 → 1: how much of a walking pose to show (0 standing still, 1 at a run). */
export function walkAmount(speedUnitsPerSec: number, runSpeed = 7): number {
  return Math.max(0, Math.min(1, speedUnitsPerSec / runSpeed));
}

/**
 * The 2D sprite's scale (x along its facing, y across) as 3D scale: forward length, height, width.
 * A crouch (shorter, wider) and a lunge (longer, narrower) both lower the body; rearing up (uniform) raises it.
 */
export function bodyScale(scaleX: number, scaleY: number): { length: number; height: number; width: number } {
  const height = scaleX === scaleY ? scaleX : Math.min(scaleX, scaleY);
  return { length: scaleX, height, width: scaleY };
}

/** Speed and heading from two positions `dtMs` apart (scene units). */
export function motion(prev: { x: number; z: number } | undefined, cur: { x: number; z: number }, dtMs: number): { speed: number; heading: number } {
  if (!prev || dtMs <= 0) return { speed: 0, heading: 0 };
  const dx = cur.x - prev.x;
  const dz = cur.z - prev.z;
  const dist = Math.hypot(dx, dz);
  return { speed: (dist / dtMs) * 1000, heading: Math.atan2(-dz, dx) };
}
