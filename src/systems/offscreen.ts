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
