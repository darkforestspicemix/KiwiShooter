import * as THREE from 'three';
import { ENEMIES, type EnemyKind } from '../config/balance';
import { PX_PER_UNIT } from './coords';
import { geo, outlined, toon } from './materials';
import { walkAmount, walkPhase } from './anim';
import { mergeStatic } from './merge';
import { riggedCharacter } from './rigged';

/**
 * 3D characters. `buildCharacter` returns a rig: the model plus how it animates. The sculpted models
 * (sculpted.ts) are used once downloaded; the simple code-built ones below stand in if one is missing.
 * All characters face +X and stand on Y = 0.
 */
export interface CharacterRig {
  root: THREE.Object3D;
  /** The mesh that shows hit flashes and the frost tint (has its own material). */
  body: THREE.Mesh;
  /** Height above the ground for the "!" / stars icon. */
  iconHeight: number;
  /** Its size as it stands (for framing it). */
  box?: THREE.Box3;
  /** Called every frame. speed: scene units/s; pose: the 2D texture key or 'burrowed'. */
  animate(s: {
    dtMs: number;
    time: number;
    speed: number;
    pose: string;
    /** The way it moves relative to the way it faces (radians, left positive), and the way it faces. */
    dir?: number;
    yaw?: number;
    act?: 'crouch' | 'lunge' | 'rear' | null;
    /** Height above the ground (scene units), and its place in a chain. */
    lift?: number;
    link?: number;
  }): void;
  /** Every material of this one character, for flashes and tints. Without it, only `body` shows them. */
  materials?: THREE.MeshStandardMaterial[];
  /** Recoil from a shot. */
  kick?(): void;
  /** Strikes its own poses for crouches and lunges, instead of being squashed and stretched. */
  posed?: boolean;
  /** A jolt from being hit. */
  flinch?(): void;
  /** The Kiwi Call. */
  call?(): void;
  /** Starts falling over; keep calling animate. */
  die?(): void;
  /** Colour of the cannon's energy. */
  glow?(color: number): void;
  /** Where shots leave the cannon, in the scene. */
  muzzle?(): THREE.Vector3;
}

export type CharacterId = 'kiwi' | EnemyKind;
export type CharacterFactory = () => CharacterRig;

const sph = (seg = 18) => geo(`unitSphere:${seg}`, () => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)));
const coneG = geo('unitCone', () => new THREE.ConeGeometry(1, 1, 12));
const cylG = geo('unitCyl', () => new THREE.CylinderGeometry(1, 1, 1, 10));
const capsuleG = geo('unitCapsule', () => new THREE.CapsuleGeometry(1, 1.4, 8, 16));

function part(g: THREE.BufferGeometry, color: number | THREE.Material, outline = true, cast = true): THREE.Mesh {
  const m = new THREE.Mesh(g, typeof color === 'number' ? toon(color) : color);
  m.castShadow = cast;
  m.receiveShadow = true;
  return outline ? outlined(m, 0.05) : m;
}

function at<T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T {
  o.position.set(x, y, z);
  return o;
}

/** A tail along a gentle curve, from `points` (local, scene units). */
function tail(points: [number, number, number][], radius: number, color: number): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return part(new THREE.TubeGeometry(curve, 16, radius, 8, false), color);
}

/** Cones spread over a sphere (Fibonacci spiral), pointing outward: spines and bristles. */
function spikes(n: number, r: number, len: number, color: number, minY = -1): THREE.Group {
  const g = new THREE.Group();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    if (y < minY) continue;
    const rad = Math.sqrt(1 - y * y);
    const th = i * 2.39996;
    const dir = new THREE.Vector3(Math.cos(th) * rad, y, Math.sin(th) * rad);
    const s = part(coneG, color, false);
    s.scale.set(len * 0.22, len, len * 0.22);
    s.position.copy(dir.clone().multiplyScalar(r + len * 0.35));
    s.quaternion.setFromUnitVectors(up, dir);
    g.add(s);
  }
  return g;
}

interface QuadOpts {
  /** Body half-length and radius (scene units). */
  len: number;
  r: number;
  color: number;
  belly?: number;
  legLen: number;
  legR: number;
  head: number;
  snout?: { len: number; r: number; color?: number };
  eyes?: number;
  noseColor?: number;
}

/** A four-legged body with legs that swing as it walks, a head and an optional snout. */
function quadruped(o: QuadOpts): { root: THREE.Group; bodyPivot: THREE.Group; body: THREE.Mesh; head: THREE.Group; legs: THREE.Group[]; animate: CharacterRig['animate'] } {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);
  const bodyMat = toon(o.color).clone(); // its own material: hit flash and frost tint
  const body = part(capsuleG, bodyMat);
  body.rotation.z = Math.PI / 2;
  body.scale.set(o.r, o.len / 1.4, o.r * 0.95);
  at(body, 0, o.legLen + o.r * 0.8, 0);
  bodyPivot.add(body);
  if (o.belly) {
    const belly = part(sph(), o.belly, false);
    belly.scale.set(o.len * 0.9, o.r * 0.45, o.r * 0.75);
    at(belly, 0.05, o.legLen + o.r * 0.45, 0);
    bodyPivot.add(belly);
  }
  const head = new THREE.Group();
  at(head, o.len + o.head * 0.6, o.legLen + o.r * 1.3, 0);
  const skull = part(sph(), o.color);
  skull.scale.setScalar(o.head);
  head.add(skull);
  if (o.snout) {
    const sn = part(coneG, o.snout.color ?? o.color);
    sn.rotation.z = -Math.PI / 2;
    sn.scale.set(o.snout.r, o.snout.len, o.snout.r);
    at(sn, o.head * 0.7 + o.snout.len * 0.4, -o.head * 0.15, 0);
    head.add(sn);
    const nose = part(sph(8), o.noseColor ?? 0x111111, false, false);
    nose.scale.setScalar(o.snout.r * 0.45);
    at(nose, o.head * 0.7 + o.snout.len * 0.85, -o.head * 0.15, 0);
    head.add(nose);
  }
  for (const z of [-1, 1]) {
    const eye = part(sph(8), o.eyes ?? 0x111111, false, false);
    eye.scale.setScalar(o.head * 0.17);
    at(eye, o.head * 0.75, o.head * 0.3, z * o.head * 0.45);
    head.add(eye);
  }
  bodyPivot.add(head);

  const legs: THREE.Group[] = [];
  for (const [x, z] of [[o.len * 0.75, 1], [o.len * 0.75, -1], [-o.len * 0.75, 1], [-o.len * 0.75, -1]] as const) {
    const pivot = at(new THREE.Group(), x, o.legLen, z * o.r * 0.6);
    const leg = part(cylG, o.color);
    leg.scale.set(o.legR, o.legLen, o.legR);
    leg.position.y = -o.legLen / 2;
    pivot.add(leg);
    root.add(pivot);
    legs.push(pivot);
  }

  let phase = 0;
  const animate: CharacterRig['animate'] = ({ dtMs, time, speed }) => {
    phase = walkPhase(phase, speed, dtMs, o.len * 1.6);
    const w = walkAmount(speed);
    // Diagonal legs move together; the body bobs twice per cycle; a slow breath when idle.
    legs.forEach((leg, i) => (leg.rotation.z = Math.sin(phase + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.7 * w));
    bodyPivot.position.y = Math.abs(Math.sin(phase)) * 0.12 * w * o.r + Math.sin(time / 500) * 0.02;
    head.rotation.z = Math.sin(phase * 2) * 0.05 * w;
  };
  return { root, bodyPivot, body, head, legs, animate };
}

const R = (kind: EnemyKind) => ENEMIES[kind].radius / PX_PER_UNIT;

function ears(head: THREE.Group, size: number, color: number, shape: 'round' | 'pointy' | 'floppy', inner?: number): void {
  for (const z of [-1, 1]) {
    let e: THREE.Mesh;
    if (shape === 'pointy') {
      e = part(coneG, color);
      e.scale.set(size * 0.45, size, size * 0.45);
      at(e, -size * 0.1, size * 0.85, z * size * 0.55);
      e.rotation.x = z * 0.25;
    } else if (shape === 'floppy') {
      e = part(sph(), color);
      e.scale.set(size * 0.35, size * 0.8, size * 0.18);
      at(e, -size * 0.1, size * 0.1, z * size * 0.95);
      e.rotation.x = z * 0.4;
    } else {
      e = part(sph(10), color);
      e.scale.set(size * 0.2, size * 0.45, size * 0.45);
      at(e, -size * 0.2, size * 0.7, z * size * 0.6);
      if (inner) {
        const i = part(sph(8), inner, false, false);
        i.scale.set(0.5, 0.7, 0.7);
        at(i, 0.6, 0, 0);
        e.add(i);
      }
    }
    head.add(e);
  }
}

function rig(root: THREE.Object3D, body: THREE.Mesh, iconHeight: number, animate: CharacterRig['animate']): CharacterRig {
  mergeStatic(root, [body]); // fewer draw calls; the body keeps its own mesh for hit flashes
  root.traverse((o) => (o.userData.character = true));
  return { root, body, iconHeight, animate };
}

// --- The kiwi ---

function kiwi(): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);
  const body = part(sph(22), toon(0x7a5230).clone());
  body.scale.set(1.05, 0.85, 0.85);
  at(body, -0.05, 1.0, 0);
  // Shaggy feather tufts.
  for (let i = 0; i < 9; i++) {
    const t = part(sph(8), 0x5e3d22, false);
    const a = (i / 9) * Math.PI * 2;
    t.scale.set(0.35, 0.2, 0.3);
    at(t, Math.cos(a) * 0.75 - 0.15, 0.95 + Math.sin(a * 2) * 0.15, Math.sin(a) * 0.7);
    bodyPivot.add(t);
  }
  const head = at(new THREE.Group(), 0.75, 1.45, 0);
  const skull = part(sph(), 0x6b4628);
  skull.scale.setScalar(0.42);
  head.add(skull);
  const beak = part(coneG, 0xe8d9a8);
  beak.scale.set(0.09, 1.15, 0.09);
  beak.rotation.z = -Math.PI / 2 - 0.25; // long, slightly down-curved
  at(beak, 0.85, -0.15, 0);
  head.add(beak);
  for (const z of [-1, 1]) {
    const eye = part(sph(8), 0x000000, false, false);
    eye.scale.setScalar(0.07);
    at(eye, 0.28, 0.12, z * 0.28);
    head.add(eye);
  }
  bodyPivot.add(body, head);
  const legs: THREE.Group[] = [];
  for (const z of [-0.3, 0.3]) {
    const pivot = at(new THREE.Group(), 0.05, 0.55, z);
    const leg = part(cylG, 0xc9a36b, false);
    leg.scale.set(0.07, 0.55, 0.07);
    leg.position.y = -0.27;
    pivot.add(leg);
    for (const a of [-0.5, 0, 0.5]) {
      const toe = part(cylG, 0xc9a36b, false);
      toe.scale.set(0.035, 0.28, 0.035);
      toe.rotation.set(0, a, -Math.PI / 2);
      at(toe, 0.12, -0.53, Math.sin(a) * 0.12);
      pivot.add(toe);
    }
    root.add(pivot);
    legs.push(pivot);
  }
  let phase = 0;
  return rig(root, body, 2.6, ({ dtMs, time, speed }) => {
    phase = walkPhase(phase, speed, dtMs, 1.2);
    const w = walkAmount(speed, 11);
    legs[0].rotation.z = Math.sin(phase) * 0.9 * w;
    legs[1].rotation.z = -Math.sin(phase) * 0.9 * w;
    bodyPivot.position.y = Math.abs(Math.sin(phase)) * 0.15 * w + Math.sin(time / 450) * 0.02;
    bodyPivot.rotation.x = Math.sin(phase) * 0.06 * w; // waddle
    head.rotation.z = Math.sin(phase * 2) * 0.06 * w;
  });
}

// --- Predators ---

function rat(): CharacterRig {
  const r = R('rat') * 0.9;
  const q = quadruped({ len: r * 1.1, r, color: 0x6e6a66, belly: 0x9a958f, legLen: r * 0.45, legR: r * 0.12, head: r * 0.55, snout: { len: r * 0.8, r: r * 0.3 }, noseColor: 0xe59aa3 });
  ears(q.head, r * 0.55, 0x8f8a85, 'round', 0xe59aa3);
  q.bodyPivot.add(tail([[-r * 1.6, q.body.position.y - r * 0.2, 0], [-r * 2.6, r * 0.35, r * 0.4], [-r * 3.6, r * 0.15, -r * 0.2]], r * 0.07, 0xd99aa0));
  return rig(q.root, q.body, r * 4.5, q.animate);
}

function cat(): CharacterRig {
  const r = R('cat') * 0.85;
  const q = quadruped({ len: r * 1.15, r, color: 0xe08a2e, belly: 0xf3c08a, legLen: r * 0.75, legR: r * 0.13, head: r * 0.6, eyes: 0x2a7d1a, snout: { len: r * 0.3, r: r * 0.25, color: 0xf3c08a }, noseColor: 0xd46a7a });
  ears(q.head, r * 0.55, 0xe08a2e, 'pointy');
  // Tabby stripes: thin bands across the top of the back.
  const stripeG = geo('stripe', () => new THREE.BoxGeometry(1, 1, 1));
  for (let i = 0; i < 4; i++) {
    const stripe = part(stripeG, 0xb8651c, false, false);
    stripe.scale.set(r * 0.13, r * 0.1, r * 1.35);
    at(stripe, -r * 0.75 + i * r * 0.45, q.body.position.y + r * 0.86, 0);
    q.bodyPivot.add(stripe);
  }
  q.bodyPivot.add(tail([[-r * 1.5, q.body.position.y, 0], [-r * 2.2, q.body.position.y + r * 0.9, 0], [-r * 2.0, q.body.position.y + r * 1.8, r * 0.3]], r * 0.12, 0xd9822b));
  return rig(q.root, q.body, r * 4.5, q.animate);
}

function possum(): CharacterRig {
  const r = R('possum') * 0.9;
  const q = quadruped({ len: r * 1.0, r, color: 0x6d5f55, belly: 0xb8aa9c, legLen: r * 0.45, legR: r * 0.14, head: r * 0.62, snout: { len: r * 0.45, r: r * 0.28, color: 0x857568 }, noseColor: 0xe8b4b8 });
  ears(q.head, r * 0.5, 0x5a4c43, 'round', 0x9c8a7c);
  // Big dark eyes.
  for (const z of [-1, 1]) {
    const eye = part(sph(10), 0x000000, false, false);
    eye.scale.setScalar(r * 0.16);
    at(eye, r * 0.45, r * 0.15, z * r * 0.3);
    q.head.add(eye);
  }
  const bush = part(sph(), 0x3b302a);
  bush.scale.set(r * 0.9, r * 0.45, r * 0.45);
  bush.rotation.z = 0.5;
  at(bush, -r * 1.7, q.body.position.y + r * 0.2, 0);
  q.bodyPivot.add(bush);
  return rig(q.root, q.body, r * 4.2, q.animate);
}

function dog(): CharacterRig {
  const r = R('dog') * 0.8;
  const q = quadruped({ len: r * 1.25, r, color: 0x8b5a2b, belly: 0xb07a45, legLen: r * 0.9, legR: r * 0.16, head: r * 0.62, snout: { len: r * 0.65, r: r * 0.32, color: 0x9c6a35 } });
  ears(q.head, r * 0.6, 0x5e3a18, 'floppy');
  const collar = part(geo('collar', () => new THREE.TorusGeometry(1, 0.18, 8, 24)), 0xc0392b, false);
  collar.scale.setScalar(r * 0.55);
  collar.rotation.y = Math.PI / 2;
  at(collar, r * 1.25, q.body.position.y + r * 0.35, 0);
  q.bodyPivot.add(collar);
  q.bodyPivot.add(tail([[-r * 1.5, q.body.position.y + r * 0.3, 0], [-r * 2.1, q.body.position.y + r * 1.0, 0]], r * 0.1, 0x7a4d24));
  return rig(q.root, q.body, r * 4.6, q.animate);
}

function stoatBody(kind: 'stoat' | 'matriarch'): CharacterRig {
  const big = kind === 'matriarch';
  const r = R(kind) * (big ? 0.8 : 0.85);
  const q = quadruped({ len: r * 1.6, r: r * 0.75, color: big ? 0x6b4630 : 0x8a5a3a, belly: 0xf2e6cf, legLen: r * 0.4, legR: r * 0.11, head: r * 0.55, eyes: big ? 0xd04a2a : 0x111111, snout: { len: r * 0.35, r: r * 0.25 } });
  ears(q.head, r * 0.4, big ? 0x5a3a24 : 0x7a4e30, 'round');
  const tailMesh = tail([[-r * 2.1, q.body.position.y, 0], [-r * 3.0, q.body.position.y + r * 0.5, 0], [-r * 3.6, q.body.position.y + r * 0.2, 0]], r * 0.14, big ? 0x5a3a24 : 0x8a5a3a);
  const tip = part(sph(10), 0x111111);
  tip.scale.setScalar(r * 0.22);
  at(tip, -r * 3.65, q.body.position.y + r * 0.2, 0);
  q.bodyPivot.add(tailMesh, tip);
  if (big) {
    // White ruff around the neck.
    const ruff = spikes(26, r * 0.55, r * 0.35, 0xf2e6cf);
    at(ruff, r * 1.3, q.body.position.y + r * 0.2, 0);
    q.bodyPivot.add(ruff);
  }
  // Underground (the Stoat Warlord burrowing): only a moving mound of snow shows.
  const mound = part(sph(), 0xe6eef5, false);
  mound.scale.set(r * 1.8, r * 0.7, r * 1.3);
  mound.visible = false;
  q.root.add(mound);
  const animate: CharacterRig['animate'] = (s) => {
    const burrowed = s.pose === 'burrowed';
    q.bodyPivot.visible = !burrowed;
    q.legs.forEach((l) => (l.visible = !burrowed));
    mound.visible = burrowed;
    if (burrowed) mound.rotation.y = Math.sin(s.time / 80) * 0.15;
    q.animate(s);
  };
  return rig(q.root, q.body, r * (big ? 4.2 : 3.5), animate);
}

function hedgehogBody(kind: 'hedgehog' | 'bighog'): CharacterRig {
  const big = kind === 'bighog';
  const r = R(kind) * 0.9;
  const root = new THREE.Group();
  // Walking: a spiny dome with a pale face.
  const walk = new THREE.Group();
  const domeMat = toon(big ? 0x5c4330 : 0x7a5c3e).clone();
  const dome = part(sph(20), domeMat);
  dome.scale.set(r * 1.2, r * 0.8, r);
  at(dome, 0, r * 0.8, 0); // dome rests on the ground
  const spines = spikes(big ? 120 : 70, 1, 0.45, big ? 0x3b2c1f : 0x4a3828, -0.15);
  spines.scale.set(r * 1.15, r * 0.8, r * 0.95);
  at(spines, -r * 0.1, r * 0.8, 0);
  const face = part(coneG, 0xd8c2a0);
  face.rotation.z = -Math.PI / 2;
  face.scale.set(r * 0.42, r * 0.9, r * 0.42);
  at(face, r * 1.2, r * 0.6, 0);
  const nose = part(sph(8), 0x111111, false, false);
  nose.scale.setScalar(r * 0.12);
  at(nose, r * 1.65, r * 0.6, 0);
  walk.add(dome, spines, face, nose);
  for (const z of [-1, 1]) {
    const eye = part(sph(8), big ? 0xd04a2a : 0x111111, false, false);
    eye.scale.setScalar(r * 0.09);
    at(eye, r * 1.2, r * 0.85, z * r * 0.22);
    walk.add(eye);
  }
  const feet: THREE.Mesh[] = [];
  for (const [x, z] of [[0.6, 1], [0.6, -1], [-0.6, 1], [-0.6, -1]] as const) {
    const f = part(sph(8), 0xd8c2a0, false);
    f.scale.set(r * 0.18, r * 0.12, r * 0.15);
    at(f, x * r, r * 0.1, z * r * 0.6);
    walk.add(f);
    feet.push(f);
  }
  // Curled up / rolling: a ball of spines.
  const ball = new THREE.Group();
  const core = part(sph(18), domeMat);
  core.scale.setScalar(r * 0.85);
  ball.add(core, spikes(big ? 150 : 90, r * 0.85, r * 0.45, big ? 0x3b2c1f : 0x4a3828));
  at(ball, 0, r * 0.85 + r * 0.45 * 0.85, 0); // spine tips just touch the ground
  ball.visible = false;
  root.add(walk, ball);
  let phase = 0;
  return rig(root, dome, r * 3.4, ({ dtMs, speed, pose }) => {
    const curled = pose.endsWith('curled') || pose.endsWith('ball');
    walk.visible = !curled;
    ball.visible = curled;
    if (curled) {
      ball.rotation.z -= (speed * dtMs) / 1000 / (r * 0.9); // rolls along its heading
      return;
    }
    phase = walkPhase(phase, speed, dtMs, r * 1.2);
    const w = walkAmount(speed, 5);
    feet.forEach((f, i) => (f.position.x = (i < 2 ? 0.6 : -0.6) * r + Math.sin(phase + (i % 3 === 0 ? 0 : Math.PI)) * r * 0.2 * w));
    walk.position.y = Math.abs(Math.sin(phase)) * r * 0.06 * w;
  });
}

function boar(): CharacterRig {
  const r = R('boar') * 0.75;
  const q = quadruped({ len: r * 1.2, r, color: 0x3d2a1c, belly: 0x5a4030, legLen: r * 0.55, legR: r * 0.17, head: r * 0.65, eyes: 0xd04a2a, snout: { len: r * 0.6, r: r * 0.38, color: 0x6b4a33 }, noseColor: 0x2b1d14 });
  ears(q.head, r * 0.5, 0x2b1d14, 'pointy');
  // Bristly mane along the back.
  for (let i = 0; i < 9; i++) {
    const b = part(coneG, 0x1c120c, false);
    b.scale.set(r * 0.12, r * 0.55, r * 0.12);
    b.rotation.z = 0.35;
    at(b, -r * 0.9 + i * r * 0.28, q.body.position.y + r * 0.95, 0);
    q.bodyPivot.add(b);
  }
  // Tusks.
  for (const z of [-1, 1]) {
    const t = part(coneG, 0xf2ead8);
    t.scale.set(r * 0.08, r * 0.45, r * 0.08);
    t.rotation.set(z * 0.3, 0, -0.5);
    at(t, r * 1.0, -r * 0.15, z * r * 0.3);
    q.head.add(t);
  }
  q.bodyPivot.add(tail([[-r * 1.4, q.body.position.y + r * 0.2, 0], [-r * 1.8, q.body.position.y + r * 0.1, 0.1]], r * 0.06, 0x2b1d14));
  return rig(q.root, q.body, r * 4.2, q.animate);
}

/** The code-built stand-ins. */
export const CHARACTERS: Record<CharacterId, CharacterFactory> = {
  kiwi,
  rat,
  cat,
  possum,
  dog,
  stoat: () => stoatBody('stoat'),
  matriarch: () => stoatBody('matriarch'),
  hedgehog: () => hedgehogBody('hedgehog'),
  bighog: () => hedgehogBody('bighog'),
  boar,
  stag: boar,
  whitepossum: possum,
  goat: boar,
  ferret: () => stoatBody('matriarch'),
  wallaby: dog,
  skitter: rat,
  spider: () => hedgehogBody('hedgehog'),
  centipede: rat,
  leech: rat,
  lizard: rat,
  basilisk: rat,
  croc: boar,
  rattler: rat,
  viper: rat,
  scorpion: () => hedgehogBody('hedgehog'),
  cobra: () => stoatBody('matriarch'),
  salamander: rat,
  beetle: () => hedgehogBody('hedgehog'),
  toad: () => hedgehogBody('hedgehog'),
  dartfrog: rat,
  eel: rat,
  otter: () => stoatBody('stoat'),
  hare: rat,
  tahr: boar,
  crab: () => hedgehogBody('hedgehog'),
  octopus: () => hedgehogBody('hedgehog'),
  jellyfish: () => hedgehogBody('hedgehog'),
  wasp: rat,
  weasel: () => stoatBody('stoat'),
};

export function buildCharacter(id: CharacterId): CharacterRig {
  return riggedCharacter(id) ?? CHARACTERS[id]();
}
