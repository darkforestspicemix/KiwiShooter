/** How long the picture reacts to a hit, ms. */
export const HURT_MS = 350;

/** Strength of the hurt effect, 1 right after a hit fading to 0. Never outside 0..1, whatever the clock does. */
export function hurtAmount(sinceMs: number): number {
  return sinceMs < 0 ? 0 : Math.max(0, 1 - sinceMs / HURT_MS);
}
