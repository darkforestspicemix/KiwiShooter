import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { model } from './assets';
import type { CharacterId, CharacterRig } from './characters';
import { blink, clamp, ease, follow, gait, Leg, Spring, step, turn } from './motion';
import { solidMaterial } from './pbr';
import { SIZE } from './sizes';

/**
 * The one-piece characters (tools/art/rigged.py): a skinned body with a painted coat. Everything here moves bones.
 * Bones rest without rotation and share the model's axes: +X ahead, +Y up, +Z to the right. So for any bone,
 * rotation.z lifts what lies ahead, rotation.y turns to the left, and rotation.x tips over to the right.
 */

type State = Parameters<CharacterRig['animate']>[0];

/** Which characters have a new model, by the name of its file. */
export const RIGGED: Partial<Record<CharacterId, string>> = { kiwi: 'kiwi2', cat: 'cat2' };

export function riggedCharacter(id: CharacterId): CharacterRig | null {
  const file = RIGGED[id];
  const src = file ? model(file) : null;
  if (!src) return null;
  const root = new THREE.Group();
  const holder = clone(src);
  holder.scale.setScalar(SIZE[id]);
  root.add(holder);
  const bones = new Map<string, THREE.Object3D>();
  const materials: THREE.MeshStandardMaterial[] = [];
  let glow: THREE.MeshStandardMaterial | null = null;
  let body: THREE.Mesh | null = null;
  holder.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones.set(o.name, o);
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isMesh) return;
    const old = mesh.material as THREE.MeshStandardMaterial;
    if (old.name.startsWith('glow')) {
      glow = new THREE.MeshStandardMaterial({ color: 0x0a0f12, roughness: 0.4 });
      glow.name = 'glow';
      mesh.material = glow;
      return;
    }
    const m = solidMaterial(old, 1);
    m.side = THREE.FrontSide;
    mesh.material = m;
    mesh.castShadow = mesh.receiveShadow = true;
    materials.push(m);
    body = mesh;
  });
  const bone = (n: string): THREE.Object3D => {
    const b = bones.get(n);
    if (!b) throw new Error(`${file}: no bone ${n}`);
    return b;
  };
  root.updateMatrixWorld(true);
  const height = new THREE.Box3().setFromObject(root).max.y;
  const act = (id === 'kiwi' ? kiwi : fourLegs)(bone, SIZE[id], glow);
  return { root, body: body!, materials, iconHeight: height + 0.7, posed: true, ...act };
}

/** Smoothed movement in the character's own frame, shared by both kinds of rig. */
class Going {
  /** 0 standing, 1 running. */
  w = 0;
  phase = Math.random();
  /** Model units per second. */
  speed = 0;
  /** Where it goes, relative to where it looks (radians, left positive). */
  dir = 0;
  /** Turning speed (radians per second). */
  spin = 0;
  stance = 0.6;
  private yaw: number | null = null;

  constructor(
    private size: number,
    private run: number,
    readonly reach: number,
  ) {}

  update(s: State): void {
    const dt = Math.max(1, s.dtMs);
    this.speed = follow(this.speed, s.speed / this.size, dt, 60);
    this.w = ease(this.speed, 0.15, this.run);
    if (s.speed > 0.4) this.dir += turn(this.dir, s.dir ?? 0) * (1 - Math.exp(-dt / 70));
    const g = gait(this.speed, this.reach);
    this.stance = g.stance;
    this.phase += (this.speed * dt) / 1000 / g.cycle;
    const yaw = s.yaw ?? 0;
    const spin = this.yaw === null ? 0 : (turn(this.yaw, yaw) / dt) * 1000;
    this.yaw = yaw;
    this.spin = follow(this.spin, clamp(spin, -14, 14), dt, 60);
  }
}

function kiwi(bone: (n: string) => THREE.Object3D, size: number, glow: THREE.MeshStandardMaterial | null): Omit<CharacterRig, 'root' | 'body' | 'materials' | 'iconHeight'> {
  const [hips, chest, neck, head, jaw, crest, lidL, lidR] = ['hips', 'chest', 'neck', 'head', 'jaw', 'crest', 'lidL', 'lidR'].map(bone);
  const [armL, foreL, handL, armR, foreR, handR] = ['armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'].map(bone);
  const rib = [['ribL1', 'ribL2'], ['ribR1', 'ribR2']].map((r) => r.map(bone));
  const legs = [new Leg(bone('thighL'), bone('shinL'), bone('footL')), new Leg(bone('thighR'), bone('shinR'), bone('footR'))];
  const hips0 = hips.position.clone();
  const foreR0 = foreR.position.clone();
  const handR0 = handR.position.clone();
  const going = new Going(size, 6, 0.95);
  const seed = Math.random() * 10;
  const plume = new Spring(0, 130, 9);
  const stream = [new Spring(0, 60, 7), new Spring(0, 45, 6)];
  const wag = [new Spring(0, 60, 6), new Spring(0, 40, 5)];
  const hit = new Spring(0, 210, 15);
  let kick = 0;
  let charge = 0;
  let calling = 0;
  let twist = 0;
  let lean = 0;
  let side = 0;
  let duck = 0;
  const colour = new THREE.Color(0x46e6ff);
  const lit = colour.clone();
  const target = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const muzzle = new THREE.Vector3();
  return {
    kick: () => {
      kick = 1;
      charge = 1;
      plume.v += 3;
    },
    flinch: () => (hit.v += 5),
    call: () => (calling = 1),
    glow: (c) => void colour.set(c),
    muzzle: () => handR.localToWorld(muzzle.set(0.42, 0, 0)),
    animate(s) {
      const { dtMs, time } = s;
      going.update(s);
      const { w, phase, dir, spin, speed } = going;
      const t = time / 1000;
      const breathe = Math.sin(t * 2.1 + seed);
      kick = Math.max(0, kick - dtMs / 170);
      charge = Math.max(0, charge - dtMs / 420);
      calling = Math.max(0, calling - dtMs / 650);
      const shout = Math.sin(Math.PI * ease(1 - calling, 0, 1)) * (calling > 0 ? 1 : 0);
      const h = hit.update(0, dtMs);
      duck = follow(duck, speed > 13 ? 1 : 0, dtMs, 45); // the dodge

      // The lower body turns toward where it walks; past a right angle it walks backwards instead.
      const back = Math.abs(dir) > 1.75;
      const way = back ? turn(0, dir + Math.PI) : dir;
      twist = follow(twist, clamp(way * 0.6, -0.85, 0.85) * w, dtMs, 90);
      lean = follow(lean, Math.cos(dir) * w, dtMs, 110);
      side = follow(side, Math.sin(dir) * w, dtMs, 110);
      const c = Math.cos(phase * 4 * Math.PI);
      const s1 = Math.sin(phase * 2 * Math.PI);

      hips.position.set(hips0.x - 0.10 * duck, hips0.y - 0.05 * w + c * 0.045 * w + breathe * 0.010 * (1 - w) - 0.20 * duck - 0.10 * shout, hips0.z + s1 * 0.035 * w);
      hips.rotation.set(s1 * 0.07 * w + side * 0.05, twist, -0.07 * lean - 0.25 * duck);
      hips.updateMatrix();
      const swing = -s1 * 0.13 * w * (back ? -1 : 1);
      chest.rotation.set(-s1 * 0.05 * w + side * 0.08, -twist * 0.9 + swing - kick * 0.07, -0.10 * lean + breathe * 0.012 - 0.14 * duck + kick * 0.05 + h * 0.9 + shout * 0.22, 'YZX');
      // The head stays on its target while the body works beneath it, like a bird's.
      neck.rotation.set(0, -(twist * 0.1 + swing) * 0.6 + clamp(spin * 0.03, -0.25, 0.25), 0.05 * lean + 0.12 * duck);
      const look = (1 - w) * (Math.sin(t * 0.7 + seed) > 0.55 ? 0.16 : Math.sin(t * 0.43 + seed) > 0.6 ? -0.14 : 0);
      head.userData.look = follow((head.userData.look as number) ?? 0, look, dtMs, 60);
      head.rotation.set(-side * 0.08 + s1 * 0.02 * w, -swing * 0.4 + (head.userData.look as number), 0.08 * lean + 0.20 * duck + c * 0.035 * w - breathe * 0.012 + kick * 0.04 - h * 0.6 + shout * 0.25);
      jaw.rotation.z = -0.05 * Math.max(0, breathe) * (1 - w) - 0.34 * shout - 0.12 * Math.max(0, h * 3);
      const shut = Math.max(blink(time, seed), clamp(Math.abs(h) * 6), shout * 0.5) * 1.15 + kick * 0.18;
      lidL.quaternion.setFromAxisAngle(target.set(Math.sin(0.72), 0, Math.cos(0.72)), -shut);
      lidR.quaternion.setFromAxisAngle(target.set(-Math.sin(0.72), 0, Math.cos(0.72)), -shut);

      // Left arm swings against the legs; the right one holds the cannon on target and takes the recoil.
      armL.rotation.set(0.06 * w + 0.35 * shout, 0.2 * shout, s1 * 0.55 * w * (back ? -1 : 1) + breathe * 0.03 + 0.2 * duck);
      foreL.rotation.set(0, 0.10 * w, 0.18 * w + Math.max(0, s1) * 0.35 * w + breathe * 0.02 + 0.3 * shout);
      handL.rotation.z = -0.1 * w;
      q.copy(hips.quaternion).multiply(chest.quaternion).invert(); // undo the body's sway: the aim is the player's
      armR.quaternion.identity().slerp(q, 0.88);
      foreR.rotation.set(0, 0, 0.17 * kick + breathe * 0.012 + 0.25 * shout);
      foreR.position.set(foreR0.x - 0.13 * kick, foreR0.y, foreR0.z);
      handR.position.set(handR0.x - 0.17 * ease(kick), handR0.y, handR0.z);

      // Crest and headband ends follow through.
      crest.rotation.z = plume.update(lean * 0.22 + 0.25 * duck + shout * 0.5 + h, dtMs);
      crest.rotation.x = -spin * 0.02;
      rib.forEach(([a, b], i) => {
        const flutter = Math.sin(t * (9 + i * 1.7) + i * 2) * 0.10 * w + Math.sin(t * 1.7 + i * 2 + seed) * 0.05;
        const lift = stream[i].update(-0.45 * w - 0.35 * duck, dtMs) + flutter;
        const sway = wag[i].update(clamp(-spin * 0.09, -0.8, 0.8) - side * 0.3, dtMs) + flutter * 0.7;
        a.rotation.set(0, sway * 0.6, lift * 0.5 + 0.18);
        b.rotation.set(0, sway, lift * 0.7 + flutter);
      });

      legs.forEach((leg, i) => {
        const st = step(phase + i * 0.5, going.stance, going.reach * (0.35 + 0.65 * w), 0.30);
        const k = w * (1 - duck * 0.6);
        const idle = (1 - w) * (i ? -0.05 : 0.05);
        target.set(leg.home.x + Math.cos(dir) * st.along * k + idle, leg.home.y + st.lift * k + 0.12 * duck, leg.home.z - Math.sin(dir) * st.along * k - Math.sin(twist) * 0.10 * (i ? -1 : 1));
        leg.reach(hips.position, hips.quaternion, target, st.pitch * k * (back ? -0.6 : 1), twist + (i ? -0.10 : 0.10));
      });

      if (glow) {
        lit.lerp(colour, 1 - Math.exp(-dtMs / 90));
        glow.emissive.copy(lit);
        glow.emissiveIntensity = 1.25 + 0.25 * Math.sin(t * 5) + 5 * charge * charge + 2 * shout;
      }
    },
  };
}

/** Cats, and later everything else on four paws: `bone` finds the same names in each. */
function fourLegs(bone: (n: string) => THREE.Object3D, size: number): Omit<CharacterRig, 'root' | 'body' | 'materials' | 'iconHeight'> {
  const [hips, spine, chest, neck, head, jaw, earL, earR, lidL, lidR] = ['hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'earL', 'earR', 'lidL', 'lidR'].map(bone);
  const tail = [1, 2, 3, 4].map((i) => bone(`tail${i}`));
  const front = ['L', 'R'].map((s) => new Leg(bone(`upper${s}`), bone(`lower${s}`), bone(`paw${s}`)));
  const hind = ['L', 'R'].map((s) => new Leg(bone(`thigh${s}`), bone(`shin${s}`), bone(`toes${s}`), bone(`hock${s}`)));
  const hips0 = hips.position.clone();
  const eye = lidL.userData.yaw as number | undefined;
  const going = new Going(size, 4.2, 0.85);
  const seed = Math.random() * 10;
  const curl = tail.map((_, i) => new Spring(0, 90 - i * 14, 8 - i));
  const hit = new Spring(0, 200, 13);
  const land = new Spring(0, 240, 17);
  let crouch = 0;
  let leap = 0;
  let wasLeaping = false;
  let dead = -1;
  let side = 1;
  const at = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const target = new THREE.Vector3();
  const axis = new THREE.Vector3();
  return {
    flinch: () => {
      hit.v += 6;
      side = -side;
    },
    die: () => (dead = 0),
    animate(s) {
      const { dtMs, time } = s;
      going.update(s);
      const { w, phase, spin } = going;
      const t = time / 1000;
      const breathe = Math.sin(t * 2.6 + seed);
      if (dead >= 0) dead = Math.min(1, dead + dtMs / 420);
      const d = dead < 0 ? 0 : ease(dead);
      crouch = follow(crouch, s.act === 'crouch' ? 1 : 0, dtMs, s.act === 'crouch' ? 90 : 45);
      const leaping = s.act === 'lunge';
      if (wasLeaping && !leaping) land.v -= 4.5; // the landing
      wasLeaping = leaping;
      leap = follow(leap, leaping ? 1 : 0, dtMs, leaping ? 45 : 70);
      const drop = land.update(0, dtMs);
      const h = hit.update(0, dtMs);
      const run = w * (1 - leap) * (1 - crouch);
      const s1 = Math.sin(phase * 2 * Math.PI);
      const c2 = Math.cos(phase * 4 * Math.PI);
      const wiggle = crouch * Math.sin(t * 17) * 0.10; // the rump, just before the pounce

      hips.position.set(hips0.x - 0.10 * crouch, hips0.y + c2 * 0.030 * run + breathe * 0.008 - 0.20 * crouch + 0.34 * leap + drop * 0.55 - 0.42 * d, hips0.z + wiggle * 0.5);
      hips.rotation.set(s1 * 0.05 * run + h * 0.35 * side + d * 1.45 * side, s1 * 0.09 * run + wiggle, c2 * 0.03 * run + 0.10 * leap - 0.05 * crouch, 'YXZ');
      hips.updateMatrix();
      spine.rotation.set(0, -s1 * 0.09 * run + clamp(spin * 0.05, -0.3, 0.3), -c2 * 0.05 * run - 0.07 * crouch + 0.05 * leap + h * 0.3);
      chest.rotation.set(-s1 * 0.05 * run, -s1 * 0.06 * run + clamp(spin * 0.05, -0.3, 0.3), 0.04 * run + 0.02 * crouch + 0.10 * leap);
      // Stalking: head low and level, eyes on the prey.
      const low = 0.30 * run + 0.45 * crouch;
      neck.rotation.set(0, clamp(spin * 0.04, -0.3, 0.3), -low * 0.9 - 0.10 * leap + breathe * 0.015);
      head.rotation.set(s1 * 0.03 * run, Math.sin(t * 0.8 + seed) * 0.14 * (1 - w) * (1 - crouch), low * 0.85 + c2 * 0.02 * run - 0.05 * leap - h * 0.5);
      jaw.rotation.z = -0.55 * leap - 0.16 * crouch - clamp(Math.abs(h) * 1.4, 0, 0.5) - 0.3 * d;
      const flat = 0.75 * crouch + 0.95 * leap + 0.25 * run;
      const twitch = Math.max(0, Math.sin(t * 1.3 + seed * 3) - 0.96) * 9;
      earL.rotation.set(-0.45 * flat - twitch, 0, 0.75 * flat);
      earR.rotation.set(0.45 * flat, 0, 0.75 * flat + twitch);
      const shut = Math.max(blink(time, seed) * 1.15, d * 1.15, -0.25 * (crouch + leap));
      const yaw = eye ?? 0.55;
      lidL.quaternion.setFromAxisAngle(axis.set(Math.sin(yaw), 0, Math.cos(yaw)), -shut);
      lidR.quaternion.setFromAxisAngle(axis.set(-Math.sin(yaw), 0, Math.cos(yaw)), -shut);
      // A wave runs down the tail; it lashes in a crouch and streams out in a leap.
      tail.forEach((b, i) => {
        const beat = Math.sin(t * (2.2 + 3 * run + 7 * crouch) - i * 0.9 + seed) * (0.12 + 0.10 * run + 0.16 * crouch);
        const sway = curl[i].update(clamp(-spin * 0.10, -0.6, 0.6) + beat, dtMs);
        const up = i === 0 ? 0.55 * (1 - run) * (1 - crouch) - 0.10 : 0.16 * (1 - leap) * (1 - crouch * 0.8);
        b.rotation.set(0, sway, -(up - 0.32 * run * (i ? -0.25 : 1)) * (1 - leap) + (i === 0 ? 0.55 : 0.18) * Math.max(crouch, leap * 0.8) + 0.25 * d);
      });

      // Forelegs hang from the chest, hind legs from the hips.
      hind.forEach((leg, i) => {
        const st = step(phase + 0.5 * i, going.stance, going.reach * (0.35 + 0.65 * w), 0.20);
        target.copy(leg.home);
        target.x += st.along * run - 0.55 * leap - 0.06 * crouch;
        target.y += st.lift * run + (0.26 + 0.10 * i) * leap;
        target.z += (i ? 1 : -1) * (0.05 * crouch - 0.02 * run) + side * 0.35 * d;
        target.y += d * (0.25 + 0.2 * i);
        leg.reach(hips.position, hips.quaternion, target, st.pitch * run - 1.1 * leap, 0, -0.9 * (st.lift / 0.2) * run * 0.5 - 0.9 * leap + 0.25 * crouch);
      });
      at.copy(spine.position).applyQuaternion(hips.quaternion).add(hips.position);
      q.copy(hips.quaternion).multiply(spine.quaternion);
      at.add(target.copy(chest.position).applyQuaternion(q));
      q.multiply(chest.quaternion);
      front.forEach((leg, i) => {
        const st = step(phase + 0.5 * i + 0.5, going.stance, going.reach * (0.35 + 0.65 * w), 0.22);
        target.copy(leg.home);
        target.x += st.along * run + 0.62 * leap + 0.16 * crouch;
        target.y += st.lift * run + (0.62 - 0.10 * i) * leap;
        target.z += (i ? 1 : -1) * (0.06 * crouch - 0.03 * run) + side * 0.35 * d;
        target.y += d * (0.25 + 0.2 * i);
        leg.reach(at, q, target, st.pitch * run + 0.7 * leap, 0);
      });
    },
  };
}

