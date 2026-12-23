import * as THREE from 'three';
import { CARD_KINDS, model, type CardKind } from './assets';
import type { CharacterId, CharacterRig } from './characters';
import { cardMaterial, solidMaterial } from './pbr';
import { walkAmount, walkPhase } from './anim';

/**
 * Characters from the sculpted models (tools/art). Each .glb has one node per moving part
 * (body, head, legs, arms, tail, ball); this turns them into the same rig the code-built ones use.
 */

/** Model units to scene units, so each animal matches its size in the game. */
const SIZE: Record<CharacterId, number> = {
  kiwi: 1.25, rat: 1.14, cat: 1.35, possum: 1.23, dog: 1.48, stoat: 1.07, matriarch: 2.07, hedgehog: 1.10, bighog: 2.37, boar: 2.28,
};

const isCard = (name: string): name is CardKind => (CARD_KINDS as readonly string[]).includes(name);

/** Fresh materials for one model, so a single character can flash; compiled shaders are shared. */
export function dress(root: THREE.Object3D, rim = 1): THREE.MeshStandardMaterial[] {
  const made = new Map<string, THREE.MeshStandardMaterial>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const src = mesh.material as THREE.MeshStandardMaterial;
    const name = src.name.split('.')[0];
    let m = made.get(name);
    if (!m) {
      m = isCard(name) ? cardMaterial(name, rim) : solidMaterial(src, rim);
      m.name = name;
      made.set(name, m);
    }
    mesh.material = m;
    mesh.castShadow = name !== 'fur' && name !== 'feather'; // the body under the coat gives the same shadow, much cheaper
    mesh.receiveShadow = true;
  });
  return [...made.values()];
}

/** The sculpted character, or null if its model isn't loaded. */
export function sculptedCharacter(id: CharacterId): CharacterRig | null {
  const src = model(id);
  if (!src) return null;
  const root = new THREE.Group();
  const holder = src.clone(true);
  holder.scale.setScalar(SIZE[id]);
  root.add(holder);
  const materials = dress(holder);
  const part = (n: string) => holder.getObjectByName(n) ?? null;
  const body = part('body')!;
  const head = part('head')!;
  const tail = part('tail');
  const ball = part('ball');
  const armL = part('armL');
  const armR = part('armR');
  const legs = (id === 'kiwi' ? ['legL', 'legR'] : ['legFL', 'legFR', 'legBL', 'legBR']).map(part).filter((p): p is THREE.Object3D => !!p);
  const upper = [body, head, tail, armL, armR].filter((p): p is THREE.Object3D => !!p);
  const base = new Map(upper.map((p) => [p, p.position.clone()]));
  if (ball) ball.visible = false;

  // The Matriarch underground: a moving mound of snow.
  let mound: THREE.Object3D | null = null;
  if (id === 'matriarch') {
    const drift = model('drift')?.clone(true);
    if (drift) {
      dress(drift, 0.5);
      drift.scale.set(2.5, 1.5, 1.9);
      drift.visible = false;
      root.add(drift);
      mound = drift;
    }
  }

  const box = new THREE.Box3();
  root.updateMatrixWorld(true);
  for (const p of [...upper, ...legs]) box.expandByObject(p);
  const height = box.max.y;
  const ballR = 0.86 * SIZE[id];
  let bodyMesh: THREE.Mesh | null = null;
  body.traverse((o) => (bodyMesh ??= (o as THREE.Mesh).isMesh ? (o as THREE.Mesh) : null));

  const seed = Math.random() * 10; // so a pack doesn't move in step
  let phase = seed;
  let kick = 0;
  let lean = 0;
  const stride = id === 'kiwi' ? 1.3 : height * 0.95;

  return {
    root,
    body: bodyMesh!,
    materials,
    iconHeight: height + 0.7,
    kick: () => (kick = 1),
    animate({ dtMs, time, speed, pose }) {
      const burrowed = pose === 'burrowed';
      const curled = !!ball && (pose.endsWith('curled') || pose.endsWith('ball'));
      if (mound) {
        mound.visible = burrowed;
        mound.rotation.y = Math.sin(time / 80) * 0.15;
      }
      const shown = !(burrowed && mound) && !curled;
      for (const p of [...upper, ...legs]) p.visible = shown;
      if (ball) {
        ball.visible = curled;
        if (curled) {
          ball.position.y = 0.86;
          ball.rotation.z -= (speed * dtMs) / 1000 / ballR;
          return;
        }
      }
      phase = walkPhase(phase, speed, dtMs, stride);
      const w = walkAmount(speed, id === 'kiwi' ? 9 : 6);
      const s = Math.sin(phase);
      const breathe = Math.sin(time / 520 + seed);
      kick = Math.max(0, kick - dtMs / 140);
      lean += (w - lean) * Math.min(1, dtMs / 120);
      if (id === 'kiwi') {
        legs[0].rotation.z = s * 0.75 * w;
        legs[1].rotation.z = -s * 0.75 * w;
        const bob = Math.abs(Math.cos(phase)) * 0.10 * w + breathe * 0.012;
        for (const p of upper) p.position.y = base.get(p)!.y + bob;
        body.rotation.set(s * 0.05 * w, 0, -0.06 * lean + breathe * 0.008);
        head.rotation.set(-s * 0.03 * w, breathe * 0.03 * (1 - w), -0.05 * lean + Math.sin(phase * 2) * 0.03 * w + kick * 0.05);
        if (armL) armL.rotation.set(0, 0.1, s * 0.45 * w + breathe * 0.03);
        if (armR) {
          // The launcher points straight ahead and recoils with every shot.
          armR.rotation.set(0, 0, 0.04 + breathe * 0.02 + kick * 0.24);
          armR.position.x = base.get(armR)!.x - kick * 0.16;
        }
        return;
      }
      // Diagonal legs move together; the back flexes, the head counter-nods, the tail follows.
      legs.forEach((l, i) => (l.rotation.z = Math.sin(phase + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.72 * w));
      const bob = Math.abs(s) * 0.07 * w + breathe * 0.010;
      for (const p of upper) p.position.y = base.get(p)!.y + bob;
      body.rotation.z = Math.cos(phase * 2) * 0.035 * w;
      body.rotation.x = s * 0.03 * w;
      head.rotation.set(0, Math.sin(time / 900 + seed) * 0.18 * (1 - w), -Math.cos(phase * 2) * 0.07 * w - 0.06 * lean + breathe * 0.02);
      if (tail) tail.rotation.set(0, Math.sin(time / 260 + seed) * (0.14 + 0.18 * w), Math.sin(phase) * 0.08 * w);
    },
  };
}
