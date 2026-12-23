/** Where a sound sits around the listener, and how the way there changes it. Pure numbers, so it can be tested. */

const PX_PER_METRE = 40;
/** The listener stands a little behind the kiwi (toward the viewer), so its own sounds come from straight ahead. */
const BEHIND = 3;

export interface Placement {
  /** Metres right of the listener (negative: left) and behind it (negative: ahead, up the screen). */
  x: number;
  z: number;
  /** Air and leaves swallow the highs of far sounds: cut above this frequency. */
  cutoffHz: number;
  /** Share sent to the map's echo; far sounds are mostly echo. */
  send: number;
}

export function place(listener: { x: number; y: number }, at: { x: number; y: number }): Placement {
  const x = (at.x - listener.x) / PX_PER_METRE;
  const dz = (at.y - listener.y) / PX_PER_METRE;
  const d = Math.hypot(x, dz);
  return { x, z: dz - BEHIND, cutoffHz: Math.max(1600, 19000 * Math.exp(-d / 14)), send: Math.min(0.75, 0.16 + d * 0.022) };
}

/** Which of `count` versions to play: never the same twice in a row. */
export function pickVersion(count: number, last: number | undefined, rnd: number): number {
  if (count <= 1) return 0;
  if (last === undefined) return Math.floor(rnd * count);
  const i = Math.floor(rnd * (count - 1));
  return i >= last ? i + 1 : i;
}
