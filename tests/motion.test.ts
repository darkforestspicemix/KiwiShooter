import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { blink, gait, Leg, Spring, step, turn } from '../src/view3d/motion';

describe('step', () => {
  it('keeps a planted foot still: it moves back as fast as the body moves on', () => {
    const { cycle, stance } = gait(3, 0.9);
    const a = step(0.1, stance, 0.9, 0.2);
    const b = step(0.3, stance, 0.9, 0.2);
    expect(a.along - b.along).toBeCloseTo(0.2 * cycle, 6);
    expect(a.lift).toBe(0);
  });
  it('has no jumps, also where the cycle starts over', () => {
    let last = step(0, 0.5, 1, 0.2);
    for (let p = 0.002; p <= 1.002; p += 0.002) {
      const s = step(p, 0.5, 1, 0.2);
      expect(Math.abs(s.along - last.along)).toBeLessThan(0.02);
      expect(Math.abs(s.lift - last.lift)).toBeLessThan(0.02);
      expect(Math.abs(s.pitch - last.pitch)).toBeLessThan(0.04);
      last = s;
    }
  });
});

describe('turn', () => {
  it('goes the short way round', () => {
    expect(turn(3, -3)).toBeCloseTo(2 * Math.PI - 6, 6);
    expect(turn(0.5, 0.2)).toBeCloseTo(-0.3, 6);
  });
});

describe('Spring', () => {
  it('settles at its goal, whatever the frame rate', () => {
    for (const dt of [4, 16, 100]) {
      const s = new Spring(0, 120, 11);
      for (let t = 0; t < 4000; t += dt) s.update(1, dt);
      expect(s.x).toBeCloseTo(1, 2);
    }
  });
});

describe('Leg', () => {
  const build = (long: boolean) => {
    const bone = (x: number, y: number, z: number, parent?: THREE.Object3D) => {
      const b = new THREE.Bone();
      b.position.set(x, y, z);
      parent?.add(b);
      return b;
    };
    const hips = bone(0.1, 1, 0);
    const thigh = bone(0, -0.1, 0.2, hips);
    const shin = bone(0.1, -0.4, 0, thigh);
    const hock = long ? bone(-0.3, -0.2, 0, shin) : null;
    const foot = long ? bone(0.05, -0.2, 0, hock!) : bone(-0.1, -0.4, 0, shin);
    return { hips, foot, leg: new Leg(thigh, shin, foot, hock) };
  };
  it('puts the foot where it is told, level with the ground, from a tilted body', () => {
    for (const long of [false, true]) {
      const { hips, foot, leg } = build(long);
      hips.rotation.set(0.1, 0.2, -0.15);
      const goal = leg.home.clone().add(new THREE.Vector3(0.15, 0.1, 0.03));
      leg.reach(hips.position, hips.quaternion, goal, 0, 0.1);
      hips.updateMatrixWorld(true);
      const at = foot.getWorldPosition(new THREE.Vector3());
      expect(at.distanceTo(goal)).toBeLessThan(1e-4);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(foot.getWorldQuaternion(new THREE.Quaternion()));
      expect(up.y).toBeCloseTo(1, 4);
    }
  });
  it('stretches toward a point out of reach instead of breaking', () => {
    const { hips, foot, leg } = build(false);
    leg.reach(hips.position, hips.quaternion, new THREE.Vector3(5, 0, 0), 0, 0);
    hips.updateMatrixWorld(true);
    const at = foot.getWorldPosition(new THREE.Vector3());
    expect(Number.isFinite(at.x)).toBe(true);
    expect(at.x).toBeGreaterThan(0.6);
  });
});

describe('blink', () => {
  it('is open most of the time and shuts now and then', () => {
    let shut = 0;
    for (let t = 0; t < 20000; t += 20) if (blink(t, 3) > 0.5) shut++;
    expect(shut).toBeGreaterThan(5);
    expect(shut).toBeLessThan(120);
  });
});
