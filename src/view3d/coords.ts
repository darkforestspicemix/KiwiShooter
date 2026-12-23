/**
 * Mapping between the game world (pixels, x right, y down) and the 3D scene
 * (units, X right, Z toward the viewer, Y up). The ground is the plane Y = 0.
 * Phaser-free and Three-free, so it can be tested.
 */

/** Pixels per 3D unit. */
export const PX_PER_UNIT = 20;

export interface V3 {
  x: number;
  y: number;
  z: number;
}

export function toScene(x: number, y: number, height = 0): V3 {
  return { x: x / PX_PER_UNIT, y: height, z: y / PX_PER_UNIT };
}

export function toWorld(p: { x: number; z: number }): { x: number; y: number } {
  return { x: p.x * PX_PER_UNIT, y: p.z * PX_PER_UNIT };
}

/** The game's facing angle (radians, y down) as a rotation about the 3D up axis, for a model facing +X. */
export function headingToYaw(angle: number): number {
  return -angle;
}

export interface CameraRig {
  /** Degrees above the ground: 90 = straight down. */
  pitchDeg: number;
  /** Distance from the camera to the point it looks at. */
  distance: number;
  fovDeg: number;
}

export const DEFAULT_RIG: CameraRig = { pitchDeg: 49, distance: 34.5, fovDeg: 38 };

/** Closer in, for phones: the picture is a hand wide, and animals have to be made out on it. */
export const PHONE_RIG: CameraRig = { ...DEFAULT_RIG, distance: 27 };

/**
 * A push of the thumb as a direction on the ground: the camera looks down at an angle, which squashes the ground
 * from top to bottom on screen, so "up a bit" for the thumb is further on the map. Keeps the length of the push.
 */
export function pushToGround(v: { x: number; y: number }, rig: CameraRig = DEFAULT_RIG): { x: number; y: number } {
  const y = v.y / Math.sin((rig.pitchDeg * Math.PI) / 180);
  const d = Math.hypot(v.x, y);
  if (d === 0) return { x: 0, y: 0 };
  const k = Math.hypot(v.x, v.y) / d;
  return { x: v.x * k, y: y * k };
}

/** Where the camera sits to look at `target` from the rig's angle, with the top of the screen pointing to -Z (up the map). */
export function cameraPosition(target: V3, rig: CameraRig = DEFAULT_RIG): V3 {
  const pitch = (rig.pitchDeg * Math.PI) / 180;
  return { x: target.x, y: target.y + rig.distance * Math.sin(pitch), z: target.z + rig.distance * Math.cos(pitch) };
}

/** Where a ray from `origin` along `dir` meets the ground (Y = 0), or null if it never does. */
export function groundHit(origin: V3, dir: V3): V3 | null {
  if (dir.y >= -1e-9) return null; // pointing level or upward
  const t = -origin.y / dir.y;
  return { x: origin.x + dir.x * t, y: 0, z: origin.z + dir.z * t };
}
