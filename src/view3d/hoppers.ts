import * as THREE from 'three';
import type { CharacterRig } from './characters';
import { blink, clamp, ease, follow, Limb, Spring, turn } from './motion';

/** How frogs and toads move (tools/art/amphibians.py). Same bones-at-rest rules as in rigged.ts. */

type State = Parameters<CharacterRig['animate']>[0];
type Moves = Pick<CharacterRig, 'animate' | 'flinch' | 'die'>;
type Bones = (name: string) => THREE.Object3D;

interface Hopper {
  /** How far its body pitches with a leap, and how soft it lands. */
  pitch: number;
  weight: number;
  /** Throat: how big it blows up when it means business. */
  puff: number;
  eyes: number;
}

export const HOPPERS: Record<'toad' | 'dartfrog', Hopper> = {
  toad: { pitch: 0.75, weight: 8, puff: 1.9, eyes: 0.75 },
  dartfrog: { pitch: 1, weight: 4.5, puff: 1.5, eyes: 0.75 },
};

/** Sits on folded legs; every hop is a push with both hind feet, a stretch through the air and a landing on its hands. */
export function hopper(bone: Bones, how: Hopper): Moves {
  const [hips, chest, head, jaw, throat, lidL, lidR] = ['hips', 'chest', 'head', 'jaw', 'throat', 'lidL', 'lidR'].map(bone);
  const home = hips.position.clone();
  const chest0 = home.clone().add(chest.position);
  const legs = (['L', 'R'] as const).flatMap((s, i) => [
    { limb: new Limb(bone(`thigh${s}`), bone(`shin${s}`), home, 0, 0, bone(`foot${s}`)), foot: bone(`foot${s}`), chain: [bone(`thigh${s}`), bone(`shin${s}`)], front: false, z: i ? 1 : -1 },
    { limb: new Limb(bone(`upper${s}`), bone(`lower${s}`), chest0, 0, 0, bone(`hand${s}`)), foot: bone(`hand${s}`), chain: [bone(`upper${s}`), bone(`lower${s}`)], front: true, z: i ? 1 : -1 },
  ]);
  const seed = Math.random() * 10;
  const land = new Spring(0, 210, 15);
  const hit = new Spring(0, 200, 13);
  let was = 0;
  let rise = 0;
  let push = 0;
  let fall = 0;
  let puff = 0;
  let lick = 0;
  let flat = 0;
  let spin = 0;
  let yaw0: number | null = null;
  let dead = -1;
  const [target, at] = [new THREE.Vector3(), new THREE.Vector3()];
  const [q, qf] = [new THREE.Quaternion(), new THREE.Quaternion()];
  return {
    flinch: () => void (hit.v += 5),
    die: () => void (dead = 0),
    animate(s: State) {
      const dt = Math.max(1, s.dtMs);
      const t = s.time / 1000;
      const up = s.lift ?? 0;
      rise = follow(rise, ((up - was) / dt) * 1000, dt, 25);
      if (was > 0.05 && up <= 0.05) land.v -= how.weight;
      was = up;
      const air = up > 0.05;
      push = follow(push, air && rise > -1.5 ? 1 : 0, dt, air ? 35 : 45); // hind legs out behind
      fall = follow(fall, air && rise <= -1.5 ? 1 : 0, dt, 60); // reaching for the ground
      const sink = land.update(0, dt);
      const h = hit.update(0, dt);
      if (dead >= 0) dead = Math.min(1, dead + dt / 400);
      const d = dead < 0 ? 0 : ease(dead);
      const yaw = s.yaw ?? 0;
      spin = follow(spin, clamp(yaw0 === null ? 0 : (turn(yaw0, yaw) / dt) * 1000, -10, 10), dt, 60);
      yaw0 = yaw;
      puff = follow(puff, s.pose.endsWith('puffed') ? 1 : 0, dt, 120);
      lick = follow(lick, s.act === 'lunge' ? 1 : 0, dt, 35);
      flat = follow(flat, !air && s.act === 'crouch' ? 1 : 0, dt, 70);
      const breathe = Math.sin(t * 3.1 + seed);

      hips.position.set(home.x + 0.10 * lick, home.y + 0.012 * breathe - 0.14 * flat + sink * 0.7 + 0.08 * puff - 0.05 * d, home.z);
      hips.rotation.set(d * Math.PI * 0.95 + h * 0.25, 0, how.pitch * (0.42 * push - 0.30 * fall) + 0.10 * puff - 0.06 * flat - 0.08 * lick - sink * 0.5, 'YXZ');
      hips.updateMatrix();
      chest.rotation.set(0, clamp(spin * 0.03, -0.2, 0.2), -0.12 * push + 0.10 * fall + 0.03 * breathe * 0.4 + 0.06 * puff);
      const look = Math.sin(t * 0.8 + seed) > 0.75 ? 0.22 : Math.sin(t * 0.57 + seed) > 0.8 ? -0.2 : 0;
      head.userData.look = follow((head.userData.look as number) ?? 0, air || flat > 0.5 || puff > 0.2 ? 0 : look, dt, 50);
      head.rotation.set(h * 0.3, (head.userData.look as number) + clamp(spin * 0.03, -0.2, 0.2), -0.24 * push + 0.20 * fall + 0.16 * lick - 0.14 * flat - h * 0.3);
      jaw.rotation.z = -0.62 * lick - 0.16 * fall - clamp(Math.abs(h), 0, 0.4) - 0.35 * d;
      const swell = 1 + (0.16 + 0.10 * (1 - puff)) * Math.max(0, Math.sin(t * 7.5 + seed)) + (how.puff - 1) * puff;
      throat.scale.set(1 + (swell - 1) * 0.6, swell, 1 + (swell - 1) * 0.8);
      const shut = Math.max(blink(s.time, seed) * 1.15, d * 1.1, 0.55 * flat, lick * 0.8) - 0.2 * puff;
      lidL.quaternion.setFromAxisAngle(axis.set(Math.sin(how.eyes), 0, Math.cos(how.eyes)), -shut);
      lidR.quaternion.setFromAxisAngle(axis.set(-Math.sin(how.eyes), 0, Math.cos(how.eyes)), -shut);

      q.copy(hips.quaternion);
      const chestAt = at.copy(chest.position).applyQuaternion(q).add(hips.position);
      const chestQ = q.multiply(chest.quaternion);
      for (const { limb, foot, chain, front, z } of legs) {
        const { rest } = limb;
        const [from, fq] = front ? [chestAt, chestQ] : [hips.position, hips.quaternion];
        const shuffle = Math.max(0, Math.sin(t * 22 + (front ? 0 : 3.1) + z)) * 0.10 * clamp(Math.abs(spin) / 4) * (air ? 0 : 1);
        target.set(rest.x, rest.y + shuffle, rest.z + z * 0.08 * flat);
        let pitch = 0;
        if (front) {
          // Tucked along its sides on the way up, out in front on the way down.
          target.lerp(q0.set(rest.x - 0.55, home.y - 0.22, rest.z * 0.85), push);
          target.lerp(q0.set(rest.x + 0.28, rest.y - 0.02, rest.z * 0.95), fall);
          pitch = -1.0 * push + 0.35 * fall;
        } else {
          target.lerp(q0.set(home.x - 1.15, home.y - 0.62, rest.z * 0.55), push);
          target.lerp(q0.set(rest.x + 0.05, rest.y + 0.05, rest.z), fall * 0.8);
          pitch = -1.9 * push * (1 - fall);
        }
        if (d > 0) target.lerp(q0.set(rest.x * 1.1 + (front ? 0.15 : -0.25), home.y + 0.62, -rest.z * 0.85), d);
        limb.reach(from, fq, target);
        qf.copy(fq).multiply(chain[0].quaternion).multiply(chain[1].quaternion).invert();
        foot.quaternion.copy(qf).multiply(q1.setFromEuler(e0.set(0, 0, pitch)));
      }
    },
  };
}
const axis = new THREE.Vector3();
const q0 = new THREE.Vector3();
const q1 = new THREE.Quaternion();
const e0 = new THREE.Euler();
