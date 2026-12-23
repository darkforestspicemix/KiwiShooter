import type { Vec2 } from './movement';

export interface Ellipse {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

export function inEllipse(p: Vec2, e: Ellipse): boolean {
  const dx = (p.x - e.x) / e.rx;
  const dy = (p.y - e.y) / e.ry;
  return dx * dx + dy * dy <= 1;
}

/**
 * Ice: velocity eases toward what the keys ask for instead of snapping to it,
 * so the kiwi slides when it turns or stops. `grip` is how much of the gap closes per second.
 */
export function slide(current: Vec2, target: Vec2, grip: number, dtMs: number): Vec2 {
  const k = 1 - Math.exp((-grip * dtMs) / 1000); // frame-rate independent easing
  return { x: current.x + (target.x - current.x) * k, y: current.y + (target.y - current.y) * k };
}

/** The Stoat Warlord picks: burrow anywhere (more when far), lunges up close, a pack when allowed. */
export function matriarchWeights(distance: number, canSummon: boolean, lungeMaxRange: number) {
  return {
    burrow: distance > 350 ? 4 : 2.5,
    lunge: distance <= lungeMaxRange ? 3.5 : 0.4,
    pack: canSummon ? 2 : 0,
  };
}
