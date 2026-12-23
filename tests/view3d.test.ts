import { describe, expect, it } from 'vitest';
import { DEFAULT_RIG, PX_PER_UNIT, cameraPosition, groundHit, headingToYaw, toScene, toWorld } from '../src/view3d/coords';
import { HURT_MS, hurtAmount } from '../src/view3d/fxTime';
import { loadViewMode, otherMode, saveViewMode } from '../src/view/viewMode';

describe('coordinates', () => {
  it('round-trips between world pixels and scene units', () => {
    const s = toScene(400, 300);
    expect(s).toEqual({ x: 400 / PX_PER_UNIT, y: 0, z: 300 / PX_PER_UNIT });
    expect(toWorld(s)).toEqual({ x: 400, y: 300 });
  });
  it('facing down the screen (+y) turns the model toward +Z', () => {
    // A model facing +X rotated by yaw: its forward becomes (cos yaw, 0, -sin yaw).
    const yaw = headingToYaw(Math.PI / 2);
    expect(Math.cos(yaw)).toBeCloseTo(0);
    expect(-Math.sin(yaw)).toBeCloseTo(1);
  });
});

describe('camera rig', () => {
  it('sits above and toward the viewer, at the rig distance', () => {
    const t = { x: 10, y: 0, z: 20 };
    const c = cameraPosition(t);
    expect(c.x).toBe(10);
    expect(c.y).toBeGreaterThan(0);
    expect(c.z).toBeGreaterThan(t.z); // toward the viewer: the top of the screen is -Z, up the map
    expect(Math.hypot(c.x - t.x, c.y - t.y, c.z - t.z)).toBeCloseTo(DEFAULT_RIG.distance);
  });
  it('a ray from the camera to its target hits the ground at the target', () => {
    const t = { x: 10, y: 0, z: 20 };
    const c = cameraPosition(t);
    const hit = groundHit(c, { x: t.x - c.x, y: t.y - c.y, z: t.z - c.z })!;
    expect(hit.x).toBeCloseTo(10);
    expect(hit.z).toBeCloseTo(20);
  });
  it('a ray pointing up never hits the ground', () => {
    expect(groundHit({ x: 0, y: 10, z: 0 }, { x: 0, y: 1, z: 0 })).toBeNull();
    expect(groundHit({ x: 0, y: 10, z: 0 }, { x: 1, y: 0, z: 0 })).toBeNull();
  });
});

describe('view mode', () => {
  const mem = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };
  it('defaults to 3D and remembers the choice', () => {
    const st = mem();
    expect(loadViewMode(st)).toBe('3d');
    saveViewMode('2d', st);
    expect(loadViewMode(st)).toBe('2d');
    expect(otherMode('3d')).toBe('2d');
  });
  it('survives blocked storage', () => {
    const broken = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
    expect(loadViewMode(broken)).toBe('3d');
    expect(() => saveViewMode('3d', broken)).not.toThrow();
  });
});

describe('hurt effect', () => {
  it('fades from 1 to 0 after a hit', () => {
    expect(hurtAmount(0)).toBe(1);
    expect(hurtAmount(HURT_MS / 2)).toBeCloseTo(0.5);
    expect(hurtAmount(HURT_MS * 5)).toBe(0);
  });
  it('is off when the hit is "in the future": the game clock restarts at 0 with every map', () => {
    expect(hurtAmount(-60_000)).toBe(0);
  });
});
