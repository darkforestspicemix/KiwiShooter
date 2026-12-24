import type { Vec2 } from './movement';

export interface ScreenRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Where to draw an edge arrow for a target outside the view: the point where the line from the
 * view centre to the target crosses the view inset by `margin`. Returns null if the target is on screen.
 */
export function edgeMarker(view: ScreenRect, target: Vec2, margin: number): { x: number; y: number; angle: number } | null {
  const inside =
    target.x >= view.x && target.x <= view.x + view.width && target.y >= view.y && target.y <= view.y + view.height;
  if (inside) return null;
  const cx = view.x + view.width / 2;
  const cy = view.y + view.height / 2;
  const dx = target.x - cx;
  const dy = target.y - cy;
  const halfW = view.width / 2 - margin;
  const halfH = view.height / 2 - margin;
  // Scale the direction so it just touches the inset rectangle.
  const t = Math.min(dx !== 0 ? halfW / Math.abs(dx) : Infinity, dy !== 0 ? halfH / Math.abs(dy) : Infinity);
  return { x: cx + dx * t, y: cy + dy * t, angle: Math.atan2(dy, dx) };
}

/** Room the home sign leaves at the top and bottom of the screen: the readouts and the weapon slots. */
const SIGN_CLEAR = 130;
/** How far above the place itself the sign floats. */
const SIGN_LIFT = 74;

/**
 * Where to draw the sign for a place the player keeps coming back to. It floats above the place while that is well
 * inside the view; further off it stays on an oval around the middle, clear of the readouts and the thumb controls.
 * `wide`: how much wider than tall the oval is; thumb buttons need a narrower one.
 * `angle` points from the sign to the place, so the move from one to the other is seamless.
 */
export function homeMarker(view: ScreenRect, target: Vec2, wide = 1.9): { x: number; y: number; angle: number } {
  const cx = view.x + view.width / 2;
  const cy = view.y + view.height / 2;
  const ry = Math.max(60, view.height / 2 - SIGN_CLEAR);
  const rx = Math.max(60, Math.min(view.width / 2 - 70, ry * wide));
  const dx = target.x - cx;
  const dy = target.y - SIGN_LIFT - cy;
  const k = 1 / Math.max(1, Math.hypot(dx / rx, dy / ry));
  const [x, y] = [cx + dx * k, cy + dy * k];
  return { x, y, angle: Math.atan2(target.y - y, target.x - x) };
}
