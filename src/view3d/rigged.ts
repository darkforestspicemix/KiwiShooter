import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { model } from './assets';
import type { CharacterId, CharacterRig } from './characters';
import { beetle, centipede, EIGHT, eightLegs } from './crawlers';
import { crab, jellyfish, octopus, wasp } from './drifters';
import { HOPPERS, hopper } from './hoppers';
import { leech, mound, scorpion, serpent, SNAKES, SPRAWL, sprawler } from './reptiles';
import { blink, clamp, ease, follow, gait, Leg, Spring, step, turn } from './motion';
import { solidMaterial } from './pbr';
import { dress } from './sculpted';
import { SIZE } from './sizes';

/**
 * The one-piece characters (tools/art/rigged.py): a skinned body with a painted coat. Everything here moves bones.
 * Bones rest without rotation and share the model's axes: +X ahead, +Y up, +Z to the right. So for any bone,
 * rotation.z lifts what lies ahead, rotation.y turns to the left, and rotation.x tips over to the right.
 */

type State = Parameters<CharacterRig['animate']>[0];

/** How an animal on four paws carries itself. */
interface Manner {
  /** How far a full cycle of steps carries it, and the speed of a full run (model units, per second). */
  reach: number;
  run: number;
  /** When each paw lands in the cycle: hind left, hind right, front left, front right. */
  beat: [number, number, number, number];
  /** How much the back bends up and down with each bound. */
  arch: number;
  /** The head's drop at a run, and how the tail is held when standing (radians up at the root). */
  low: number;
  tail: number;
  wag: number;
  /** Lunging: through the air, or at a gallop with the head down. */
  lunge: 'leap' | 'charge';
  /** Goes on its hind legs, its forepaws held up: how high it bounces with each hop. */
  hop?: number;
  /** Stands up tall instead of rearing: how much further back it leans (radians). */
  stand?: number;
  /** Which way the eyes look, from straight ahead (matches the model). */
  eyes: number;
}

const TROT: Manner['beat'] = [0, 0.5, 0.5, 1];
const BOUND: Manner['beat'] = [0, 0.1, 0.5, 0.62];

type Crawler = 'spider' | 'skitter' | 'centipede' | 'beetle';
type Scaly = 'leech' | 'lizard' | 'basilisk' | 'croc' | 'rattler' | 'viper' | 'scorpion' | 'cobra' | 'salamander' | 'eel' | 'toad' | 'dartfrog';
type Drifter = 'crab' | 'octopus' | 'jellyfish' | 'wasp';

const MANNERS: Record<Exclude<CharacterId, 'kiwi' | Crawler | Scaly | Drifter>, Manner> = {
  cat: { reach: 0.85, run: 4.2, beat: TROT, arch: 0, low: 0.3, tail: 0.45, wag: 1, lunge: 'leap', eyes: 0.4 },
  rat: { reach: 0.6, run: 4.2, beat: TROT, arch: 0.05, low: 0.12, tail: 0, wag: 0.8, lunge: 'leap', eyes: 0.62 },
  possum: { reach: 0.6, run: 3.4, beat: TROT, arch: 0.04, low: 0.15, tail: 0.1, wag: 0.7, lunge: 'leap', eyes: 0.5 },
  dog: { reach: 0.95, run: 4.4, beat: TROT, arch: 0.03, low: 0.22, tail: 0.1, wag: 1.3, lunge: 'charge', eyes: 0.4 },
  stoat: { reach: 0.7, run: 4, beat: BOUND, arch: 0.24, low: 0.1, tail: 0.1, wag: 0.7, lunge: 'leap', eyes: 0.52 },
  matriarch: { reach: 0.7, run: 3, beat: BOUND, arch: 0.18, low: 0.1, tail: 0.1, wag: 0.9, lunge: 'leap', eyes: 0.52 },
  boar: { reach: 0.75, run: 3, beat: TROT, arch: 0.03, low: 0.12, tail: 0, wag: 0.8, lunge: 'charge', eyes: 0.62 },
  hedgehog: { reach: 0.36, run: 2.4, beat: TROT, arch: 0.02, low: 0, tail: 0, wag: 0.2, lunge: 'charge', eyes: 0.6 },
  stag: { reach: 1.25, run: 4, beat: TROT, arch: 0.04, low: 0.3, tail: 0.1, wag: 0.5, lunge: 'charge', eyes: 0.62 },
  whitepossum: { reach: 0.6, run: 3, beat: TROT, arch: 0.04, low: 0.12, tail: 0.1, wag: 0.8, lunge: 'leap', eyes: 0.5 },
  goat: { reach: 0.95, run: 3.6, beat: TROT, arch: 0.05, low: 0.34, tail: 0.3, wag: 0.8, lunge: 'charge', eyes: 0.62 },
  ferret: { reach: 0.75, run: 3, beat: BOUND, arch: 0.26, low: 0.1, tail: 0.15, wag: 1, lunge: 'leap', eyes: 0.5 },
  wallaby: { reach: 1.3, run: 3, beat: [0, 0.03, 0, 0], arch: 0, low: 0, tail: 0, wag: 0.35, lunge: 'leap', eyes: 0.66, hop: 0.42 },
  otter: { reach: 0.7, run: 4, beat: BOUND, arch: 0.22, low: 0.08, tail: 0.05, wag: 0.7, lunge: 'leap', eyes: 0.48, stand: 0.55 },
  hare: { reach: 1.05, run: 3.6, beat: BOUND, arch: 0.3, low: 0.02, tail: 0.3, wag: 0.3, lunge: 'leap', eyes: 0.92 },
  tahr: { reach: 0.85, run: 3.4, beat: TROT, arch: 0.05, low: 0.3, tail: 0.3, wag: 0.8, lunge: 'charge', eyes: 0.62 },
  weasel: { reach: 0.65, run: 4, beat: BOUND, arch: 0.32, low: 0.06, tail: 0.15, wag: 1.1, lunge: 'leap', eyes: 0.54 },
  bighog: { reach: 0.36, run: 2, beat: TROT, arch: 0.02, low: 0, tail: 0, wag: 0.2, lunge: 'charge', eyes: 0.6 },
};

/** Parts that shine by themselves: the Goat's horn rings, the White Possum's mushrooms, marks that warn. */
const SHINE: Partial<Record<CharacterId, [color: number, strength: number]>> = { goat: [0xff3c0a, 2.2], whitepossum: [0x1c94ff, 1.3], spider: [0xff4a10, 2.4], skitter: [0x20e0b0, 1.6], centipede: [0xffa01c, 2.2], scorpion: [0xffb81c, 2.4], salamander: [0xff5a14, 2], beetle: [0xffb020, 2.4], eel: [0x3ad8ff, 1.8], jellyfish: [0xffc060, 2], wasp: [0xff7a18, 2.2] };
/** And how they flare up when something is about to happen. */
const FLARE: Partial<Record<CharacterId, string>> = { salamander: 'hot', beetle: 'open', eel: 'charged', jellyfish: 'lit' };

/** The character's model with its bones ready to move, or null if it isn't loaded. */
export function riggedCharacter(id: CharacterId): CharacterRig | null {
  const src = model(id);
  if (!src) return null;
  const root = new THREE.Group();
  const holder = clone(src);
  holder.scale.setScalar(SIZE[id]);
  root.add(holder);
  const bones = new Map<string, THREE.Object3D>();
  const materials: THREE.MeshStandardMaterial[] = [];
  let glow: THREE.MeshStandardMaterial | null = null;
  let body: THREE.Mesh | null = null;
  let ball: THREE.Mesh | null = null;
  const skins: THREE.Mesh[] = [];
  /** The centipede's pieces. */
  const pieces: Record<'head' | 'segment' | 'hindmost', THREE.Object3D[]> = { head: [], segment: [], hindmost: [] };
  let film: THREE.MeshStandardMaterial | null = null; // a wasp's wings
  let solid: THREE.MeshStandardMaterial | null = null; // one per character, so it can flash on its own
  holder.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones.set(o.name, o);
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isMesh) return;
    let under: string = 'head';
    for (let p: THREE.Object3D | null = mesh; p && p !== holder; p = p.parent) if (p.name in pieces && !(p as THREE.Bone).isBone) under = p.name;
    pieces[under as keyof typeof pieces].push(mesh);
    const old = mesh.material as THREE.MeshStandardMaterial;
    if (old.name.startsWith('glow')) {
      glow = new THREE.MeshStandardMaterial({ color: 0x0a0f12, roughness: 0.4 });
      glow.name = 'glow';
      const shine = SHINE[id];
      if (shine) {
        glow.emissive.set(shine[0]);
        glow.emissiveIntensity = shine[1];
      }
      mesh.material = glow;
      return;
    }
    if (!solid) {
      solid = solidMaterial(old, 1);
      solid.side = THREE.FrontSide;
      if (id === 'whitepossum' || id === 'hare') solid.color.multiplyScalar(0.62); // white fur right under the kiwi's lamp would burn out
      materials.push(solid);
    }
    mesh.material = solid;
    mesh.castShadow = mesh.receiveShadow = true;
    if (within(mesh, holder, 'wings')) {
      if (!film) {
        film = solid.clone();
        Object.assign(film, { transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false });
        film.color.multiplyScalar(0.7);
        film.emissive.set(0x3a2408);
        materials.push(film);
      }
      mesh.material = film;
      mesh.castShadow = false;
      return;
    }
    if (within(mesh, holder, 'curled')) ball = mesh;
    else {
      skins.push(mesh);
      body ??= mesh;
    }
  });
  const bone = (n: string): THREE.Object3D => {
    const b = bones.get(n);
    if (!b) throw new Error(`${id}: no bone ${n}`);
    return b;
  };
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  for (const s of skins) if (id !== 'centipede' || pieces.head.includes(s)) box.expandByObject(s);
  let act: Pick<CharacterRig, 'animate'>;
  if (id === 'beetle') act = beetle(bone, SIZE[id]);
  else if (id === 'toad' || id === 'dartfrog') act = hopper(bone, HOPPERS[id]);
  else if (id === 'kiwi') act = kiwi(bone, SIZE[id], glow);
  else if (id === 'centipede') act = centipede(bone, SIZE[id], pieces);
  else if (id === 'spider' || id === 'skitter') {
    const silk = id === 'spider' ? thread() : null;
    if (silk) root.add(silk);
    act = eightLegs(bone, SIZE[id], EIGHT[id], silk);
  } else if (id === 'lizard' || id === 'basilisk' || id === 'croc' || id === 'salamander') act = sprawler(bone, SIZE[id], SPRAWL[id]);
  else if (id === 'rattler' || id === 'viper' || id === 'cobra' || id === 'eel') {
    act = serpent(bone, SIZE[id], SNAKES[id]);
    // Modelled straight, neck first; it winds about its middle.
    box.translate(new THREE.Vector3(SNAKES[id].ahead * SIZE[id], 0, 0));
    box.min.x *= 0.8;
    box.max.y *= 1.5;
  } else if (id === 'scorpion') act = scorpion(bone, SIZE[id]);
  else if (id === 'leech') act = leech(bone, SIZE[id]);
  else if (id === 'crab') act = crab(bone, SIZE[id]);
  else if (id === 'octopus') act = octopus(bone, SIZE[id]);
  else if (id === 'jellyfish' || id === 'wasp') {
    act = id === 'wasp' ? wasp(bone, SIZE[id]) : jellyfish(bone, SIZE[id]);
    box.max.y += (id === 'wasp' ? 0.6 : 1.1) * SIZE[id]; // modelled where it stands, not where it flies
  } else act = fourLegs(bone, SIZE[id], MANNERS[id]);
  const rig: CharacterRig = { root, body: body!, materials, iconHeight: box.max.y + 0.7, box, posed: true, ...act };
  if (glow && FLARE[id]) flare(rig, glow, SHINE[id]![1], FLARE[id]!);
  if (ball) curl(rig, ball, bone('ball'), skins, SIZE[id]);
  if (id === 'matriarch') burrow(rig, holder, snowdrift());
  if (id === 'octopus') camouflage(rig, solid!);
  if (id === 'viper') burrow(rig, holder, mound(0xc4935a, 1.25));
  if (id === 'croc') burrow(rig, holder, mound(0x2c2a18, 2.3, true));
  return rig;
}

/** Its marks burn low, and blaze while it is in the pose that ends with `pose`. */
function flare(rig: CharacterRig, glow: THREE.MeshStandardMaterial, base: number, pose: string): void {
  const { animate, die } = rig;
  let hot = 0;
  let out = 1;
  rig.die = () => {
    out = 0;
    die?.();
  };
  rig.animate = (s) => {
    hot = follow(hot, s.pose.endsWith(pose) ? 1 : 0, s.dtMs, 110);
    glow.emissiveIntensity = (base * (0.85 + 0.15 * Math.sin(s.time / 310)) + hot * (4.2 + 1.4 * Math.sin(s.time / 31))) * out;
    animate(s);
  };
}

/** Whether `o` is part of the mesh with this name. */
function within(o: THREE.Object3D, top: THREE.Object3D, name: string): boolean {
  for (let p: THREE.Object3D | null = o; p && p !== top; p = p.parent) if (p.name === name) return true;
  return false;
}

/** Fades into the ground while its pose ends with 'hidden'; a shimmer is all that gives it away. */
function camouflage(rig: CharacterRig, skin: THREE.MeshStandardMaterial): void {
  const { animate } = rig;
  let seen = 1;
  skin.transparent = true;
  rig.animate = (s) => {
    const hidden = s.pose.endsWith('hidden');
    seen = follow(seen, hidden ? 0.24 + 0.08 * Math.sin(s.time / 420) : 1, s.dtMs, 130);
    skin.opacity = seen;
    rig.body.castShadow = seen > 0.7;
    animate(s);
  };
}

/** What a spider hangs by. */
function thread(): THREE.Object3D {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 14, 5).translate(-0.4, 7, 0), new THREE.MeshBasicMaterial({ color: 0xdfe8f4, transparent: true, opacity: 0.7, depthWrite: false }));
  m.visible = false;
  return m;
}

/** Hedgehogs: rolled up, a ball of spines takes the animal's place and rolls along the ground. */
function curl(rig: CharacterRig, ball: THREE.Mesh, bone: THREE.Object3D, skins: THREE.Mesh[], size: number): void {
  const walk = rig.animate;
  const r = 0.86;
  ball.visible = false;
  bone.position.set(0, r, 0);
  rig.root.updateMatrixWorld(true); // so whoever measures the character finds the ball in its place
  let was = false;
  let pop = 1;
  rig.animate = (s) => {
    const curled = s.pose.endsWith('curled') || s.pose.endsWith('ball');
    if (curled !== was) pop = 0;
    was = curled;
    pop = Math.min(1, pop + s.dtMs / 160);
    ball.visible = curled;
    for (const m of skins) m.visible = !curled;
    const squash = 1 + 0.16 * Math.sin(pop * Math.PI);
    rig.root.children[0].scale.set(size * squash, (size * (2 - squash) * (0.75 + 0.25 * pop)), size * squash);
    if (curled) bone.rotation.z -= (s.speed * s.dtMs) / 1000 / (r * size);
    else walk(s);
  };
}

function snowdrift(): THREE.Object3D | null {
  const drift = model('drift')?.clone(true);
  if (!drift) return null;
  dress(drift, 0.5);
  drift.scale.set(2.5, 1.5, 1.9);
  return drift;
}

/** Underground: a moving mound takes its place. */
function burrow(rig: CharacterRig, holder: THREE.Object3D, mound: THREE.Object3D | null): void {
  if (!mound) return;
  mound.visible = false;
  rig.root.add(mound);
  const walk = rig.animate;
  rig.animate = (s) => {
    const under = s.pose === 'burrowed';
    mound.visible = under;
    holder.visible = !under;
    mound.rotation.y = Math.sin(s.time / 80) * 0.15;
    if (!under) walk(s);
  };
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

/** Everything on four paws: `bone` finds the same names in each. Distances are for a cat; `k` fits them to the animal. */
function fourLegs(bone: (n: string) => THREE.Object3D, size: number, how: Manner): Omit<CharacterRig, 'root' | 'body' | 'materials' | 'iconHeight'> {
  const [hips, spine, chest, neck, head, jaw, earL, earR, lidL, lidR] = ['hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'earL', 'earR', 'lidL', 'lidR'].map(bone);
  const tail = [1, 2, 3, 4].map((i) => bone(`tail${i}`));
  const front = ['L', 'R'].map((s) => new Leg(bone(`upper${s}`), bone(`lower${s}`), bone(`paw${s}`)));
  const hind = ['L', 'R'].map((s) => new Leg(bone(`thigh${s}`), bone(`shin${s}`), bone(`toes${s}`), bone(`hock${s}`)));
  const hips0 = hips.position.clone();
  const k = hips0.y / 0.98;
  const chest0 = hips0.clone().add(spine.position).add(chest.position);
  const going = new Going(size, how.run, how.reach);
  const leaps = how.lunge === 'leap';
  const tall = how.stand ?? 0;
  let slide = 0;
  let kick = 0;
  let flatten = 0;
  let dance = 0;
  let roll = 0;
  const seed = Math.random() * 10;
  const curl = tail.map((_, i) => new Spring(0, 90 - i * 14, 8 - i));
  const hit = new Spring(0, 200, 13);
  const land = new Spring(0, 240, 17);
  let crouch = 0;
  let leap = 0;
  let charge = 0;
  let rear = 0;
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
      // Hopping: the whole body goes up while the feet are off the ground.
      const air = how.hop ? Math.sin(Math.PI * Math.max(0, (phase - Math.floor(phase) - going.stance) / (1 - going.stance))) * how.hop * w : 0;
      if (dead >= 0) dead = Math.min(1, dead + dtMs / 420);
      const d = dead < 0 ? 0 : ease(dead);
      crouch = follow(crouch, s.act === 'crouch' ? 1 : 0, dtMs, s.act === 'crouch' ? 90 : 45);
      const leaping = s.act === 'lunge';
      if (wasLeaping && !leaping) land.v -= 4.5; // the landing
      wasLeaping = leaping;
      leap = follow(leap, leaping && leaps ? 1 : 0, dtMs, leaping ? 45 : 70);
      charge = follow(charge, leaping && !leaps ? 1 : 0, dtMs, 60);
      rear = follow(rear, s.act === 'rear' ? 1 : 0, dtMs, 90);
      const flat = s.pose.endsWith('sliding'); // on its belly, legs trailing
      if (slide > 0.5 && !flat) land.v += 2;
      slide = follow(slide, flat ? 1 : 0, dtMs, 50);
      kick = follow(kick, s.pose.endsWith('kicking') ? 1 : 0, dtMs, 45); // on its forepaws, hind feet flung out behind
      flatten = follow(flatten, s.pose.endsWith('lying') ? 1 : 0, dtMs, 80);
      dance = follow(dance, s.pose.endsWith('dancing') ? 1 : 0, dtMs, 70);
      const tumbling = s.pose.endsWith('rolling');
      roll = tumbling ? Math.min(1, roll + dtMs / 300) : roll > 0.5 ? 0 : roll;
      const spun = Math.sin((Math.PI / 2) * roll) * 2 * Math.PI;
      const ball = Math.sin(Math.PI * roll);
      const [d1, d2] = [Math.sin(t * 11 + seed) * dance, Math.abs(Math.sin(t * 11 + seed)) * dance];
      const dig = s.act === 'crouch' && !leaps ? crouch : 0; // pawing the ground before a charge
      const drop = land.update(0, dtMs);
      const h = hit.update(0, dtMs);
      const run = w * (1 - leap) * (1 - crouch) * (1 - rear) * (1 - slide);
      const arch = Math.sin((phase + 0.1) * 2 * Math.PI) * run * (how.arch + 0.10 * charge);
      const s1 = Math.sin(phase * 2 * Math.PI);
      const c2 = Math.cos(phase * 4 * Math.PI);
      const wiggle = leaps ? crouch * Math.sin(t * 17) * 0.10 : 0; // the rump, just before the pounce

      hips.position.set(hips0.x - (0.10 * crouch + 0.16 * rear) * k, hips0.y + (c2 * 0.030 * run + Math.abs(arch) * 0.25 + breathe * 0.008 - 0.20 * crouch * (leaps ? 1 : 0.45) - 0.14 * rear + 0.34 * leap + drop * 0.55 - 0.42 * d + air - 0.36 * slide + 0.10 * tall * rear + 0.30 * kick - 0.42 * flatten + 0.38 * d2 + 0.25 * ball) * k, hips0.z + wiggle * 0.5 * k);
      hips.rotation.set(s1 * 0.05 * run + h * 0.35 * side + d * 1.45 * side + slide * 0.16 * Math.sin(t * 9 + seed) + spun + 0.35 * d1, s1 * 0.09 * run + wiggle + 0.55 * d1, c2 * 0.03 * run + arch * 0.9 + 0.10 * leap - 0.05 * crouch - 0.10 * dig + (0.42 + tall) * rear - 0.72 * kick + 0.45 * d2 * Math.sin(t * 5.5 + seed), 'YXZ');
      hips.updateMatrix();
      spine.rotation.set(0, -s1 * 0.09 * run + clamp(spin * 0.05, -0.3, 0.3) - 0.5 * d1, -c2 * 0.05 * run - arch * 1.3 - 0.07 * crouch + 0.05 * leap + 0.18 * rear + h * 0.3 + 0.10 * slide + 0.42 * kick - 0.55 * d2 - 0.5 * ball);
      chest.rotation.set(-s1 * 0.05 * run, -s1 * 0.06 * run + clamp(spin * 0.05, -0.3, 0.3), 0.04 * run - arch * 0.6 + 0.02 * crouch + 0.10 * leap + 0.12 * rear);
      // Stalking: head low and level, eyes on the prey.
      const low = how.low * run + 0.45 * crouch + 0.38 * charge;
      const roar = rear * (0.75 + 0.25 * Math.sin(t * 34));
      neck.rotation.set(0, clamp(spin * 0.04, -0.3, 0.3), -low * 0.9 - 0.10 * leap - 0.10 * rear + arch * 0.8 + breathe * 0.015 + 0.25 * kick - 0.30 * flatten + 0.35 * d2 - 0.4 * ball);
      head.rotation.set(s1 * 0.03 * run, Math.sin(t * 0.8 + seed) * 0.14 * (1 - w) * (1 - crouch) - 0.5 * d1, low * (0.85 - 0.45 * charge) + c2 * 0.02 * run - 0.05 * leap - (0.25 + tall) * rear - h * 0.5 + 0.20 * slide);
      jaw.rotation.z = -0.55 * leap - 0.42 * slide - 0.40 * charge - 0.16 * crouch - 0.65 * roar - clamp(Math.abs(h) * 1.4, 0, 0.5) - 0.3 * d;
      const back = 0.75 * crouch + 0.95 * leap + 0.8 * slide + 0.6 * charge + 0.7 * rear + 0.25 * run + 1.25 * flatten + 0.8 * kick;
      const twitch = Math.max(0, Math.sin(t * 1.3 + seed * 3) - 0.96) * 9;
      earL.rotation.set(-0.45 * back - twitch, 0, 0.75 * back);
      earR.rotation.set(0.45 * back, 0, 0.75 * back + twitch);
      const shut = Math.max(blink(time, seed) * 1.15, d * 1.15, -0.25 * (crouch + leap + charge + rear));
      const yaw = how.eyes;
      lidL.quaternion.setFromAxisAngle(axis.set(Math.sin(yaw), 0, Math.cos(yaw)), -shut);
      lidR.quaternion.setFromAxisAngle(axis.set(-Math.sin(yaw), 0, Math.cos(yaw)), -shut);
      // A wave runs down the tail; it lashes in a crouch and streams out in a leap.
      tail.forEach((b, i) => {
        const beat = Math.sin(t * (2.2 + 3 * run + 7 * crouch) - i * 0.9 + seed) * (0.12 + 0.10 * run + 0.16 * crouch) * how.wag;
        const sway = curl[i].update(clamp(-spin * 0.10, -0.6, 0.6) + beat, dtMs);
        const up = i === 0 ? (how.tail + 0.10) * (1 - run) * (1 - crouch) - 0.10 : 0.16 * (1 - leap) * (1 - crouch * 0.8);
        b.rotation.set(0, sway, -(up - 0.32 * run * (how.tail > 0.3 ? 1 : 0.3) * (i ? -0.25 : 1)) * (1 - leap) + (i === 0 ? 0.55 : 0.18) * (how.tail > 0.3 ? 1 : 0.25) * Math.max(crouch, leap * 0.8) + 0.25 * d);
      });

      // Forelegs hang from the chest, hind legs from the hips.
      hind.forEach((leg, i) => {
        const st = step(phase + how.beat[i], going.stance, going.reach * (0.35 + 0.65 * w), 0.20 * k);
        target.copy(leg.home);
        target.x += st.along * run + (-0.55 * leap - 0.06 * crouch - 0.72 * slide - 1.0 * kick + 0.10 * flatten) * k;
        target.y += st.lift * run + (air * 0.8 + (0.26 + 0.10 * i) * leap + 0.16 * slide + (0.85 + 0.12 * i) * kick + 0.40 * d2 + 0.55 * ball + d * (0.25 + 0.2 * i)) * k;
        target.z += ((i ? 1 : -1) * (0.05 * crouch - 0.02 * run + 0.06 * rear) + side * 0.35 * d) * k;
        leg.reach(hips.position, hips.quaternion, target, st.pitch * run - 1.1 * leap - 1.3 * slide - 1.5 * kick, 0, -0.9 * (st.lift / (0.2 * k)) * run * 0.5 - 0.9 * leap + 0.25 * crouch);
      });
      at.copy(spine.position).applyQuaternion(hips.quaternion).add(hips.position);
      q.copy(hips.quaternion).multiply(spine.quaternion);
      at.add(target.copy(chest.position).applyQuaternion(q));
      q.multiply(chest.quaternion);
      front.forEach((leg, i) => {
        const st = step(phase + how.beat[i + 2], going.stance, going.reach * (0.35 + 0.65 * w), 0.22 * k);
        const paw = i ? 0 : dig * Math.max(0, Math.sin(t * 13)); // one forefoot scrapes
        const box = rear * Math.sin(t * 15 + i * 2.4) * 0.10;
        if (how.hop) {
          // Forepaws held up in front of the chest: they go where it goes, and box when it roars.
          target.copy(leg.home).sub(chest0).applyQuaternion(q).add(at);
          target.x += (0.30 * leap + 0.34 * rear + box * 2.2 + 0.05 * Math.sin(t * 3 + i * 2) - 0.10 * air) * k;
          target.y += (0.10 * leap + 0.26 * rear + box * 1.6 + 0.12 * air) * k;
          leg.reach(at, q, target, 0.4 * rear, 0);
          return;
        }
        target.copy(leg.home);
        target.x += st.along * run + (0.62 * leap + 0.16 * crouch * (leaps ? 1 : 0.3) - 0.34 * paw + (0.10 - 0.55 * tall) * rear + box - 0.62 * slide) * k;
        target.y += st.lift * run + ((0.62 - 0.10 * i) * leap + 0.14 * paw + (0.62 + 0.9 * tall + box) * rear + 0.20 * slide + (0.35 + 0.15 * i) * d2 + 0.55 * ball + d * (0.25 + 0.2 * i)) * k;
        target.z += ((i ? 1 : -1) * (0.06 * crouch - 0.03 * run) + side * 0.35 * d) * k;
        leg.reach(at, q, target, st.pitch * run - 1.2 * slide + 0.7 * leap - 0.5 * rear - 0.6 * paw, 0);
      });
    },
  };
}

