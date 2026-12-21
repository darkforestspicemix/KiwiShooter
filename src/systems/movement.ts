export interface Vec2 {
  x: number;
  y: number;
}

export interface DirectionKeys {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

/** Turns pressed keys into a velocity; diagonals are normalised so they are not faster. */
export function velocityFromKeys(keys: DirectionKeys, speed: number): Vec2 {
  const x = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const y = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (x === 0 && y === 0) return { x: 0, y: 0 };
  const len = Math.hypot(x, y);
  return { x: (x / len) * speed, y: (y / len) * speed };
}

/** Angle in radians from one point to another. */
export function aimAngle(from: Vec2, to: Vec2): number {
  return Math.atan2(to.y - from.y, to.x - from.x);
}
