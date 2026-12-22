import * as THREE from 'three';
import { ENEMIES, type EnemyKind, type PickupKind } from '../config/balance';
import type { Biome } from '../config/chapters';
import type { ObstacleType } from '../view/types';
import { PX_PER_UNIT } from './coords';
import { geo, outlined, toon } from './materials';

/**
 * Placeholder models built from simple shapes (G2). Every model the 3D view uses is built here,
 * so G3 can replace them one by one (code-built or glTF) without touching the rest of the view.
 * All models face +X and stand on Y = 0.
 */

const u = (px: number) => px / PX_PER_UNIT;

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, cast = true): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

const sphere = (r: number) => geo(`sphere:${r}`, () => new THREE.SphereGeometry(r, 20, 14));
const cone = (r: number, h: number) => geo(`cone:${r}:${h}`, () => new THREE.ConeGeometry(r, h, 16));
const cyl = (r: number, h: number) => geo(`cyl:${r}:${h}`, () => new THREE.CylinderGeometry(r, r, h, 12));

export function buildKiwi(): THREE.Object3D {
  const g = new THREE.Group();
  const body = outlined(mesh(sphere(0.9), toon(0x7a5230)));
  body.scale.set(1.15, 0.85, 1);
  body.position.y = 0.95;
  const head = outlined(mesh(sphere(0.42), toon(0x6b4628)));
  head.position.set(0.85, 1.35, 0);
  const beak = mesh(cone(0.09, 1.1), toon(0xe8d9a8));
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(1.75, 1.25, 0);
  for (const z of [-0.12, 0.12]) {
    const eye = mesh(sphere(0.06), toon(0x000000), false);
    eye.position.set(1.15, 1.45, z * 2);
    g.add(eye);
  }
  for (const z of [-0.3, 0.3]) {
    const leg = mesh(cyl(0.07, 0.5), toon(0xc9a36b));
    leg.position.set(0.1, 0.25, z);
    g.add(leg);
  }
  g.add(body, head, beak);
  g.userData.tintTarget = body;
  return g;
}

const ENEMY_COLORS: Record<EnemyKind, number> = {
  rat: 0x6e6a66,
  cat: 0xe08a2e,
  possum: 0x6d5f55,
  dog: 0x8b5a2b,
  boar: 0x3d2a1c,
  stoat: 0x8a5a3a,
  matriarch: 0x6b4630,
  hedgehog: 0x7a5c3e,
  bighog: 0x5c4330,
};

/** A body, a head and eyes in the predator's colour, sized from its collision radius. */
export function buildEnemy(kind: EnemyKind): THREE.Object3D {
  const r = u(ENEMIES[kind].radius) * 1.15;
  const color = ENEMY_COLORS[kind];
  const g = new THREE.Group();
  const bodyMat = toon(color).clone(); // own material, so hit flashes and frost tint only this one
  const body = outlined(mesh(sphere(1), bodyMat));
  body.scale.set(r * 1.35, r * 0.9, r);
  body.position.y = r * 0.95;
  const head = outlined(mesh(sphere(1), toon(color)));
  head.scale.setScalar(r * 0.6);
  head.position.set(r * 1.2, r * 1.2, 0);
  for (const z of [-1, 1]) {
    const eye = mesh(sphere(1), toon(kind === 'boar' || kind === 'matriarch' || kind === 'bighog' ? 0xd04a2a : 0x000000), false);
    eye.scale.setScalar(r * 0.12);
    eye.position.set(r * 1.65, r * 1.35, z * r * 0.28);
    g.add(eye);
  }
  g.add(body, head);
  g.userData.tintTarget = body;
  g.userData.radius = r;
  return g;
}

const OBSTACLE_COLORS: Record<Biome, { trunk: number; canopy: number; log: number; top?: number }> = {
  bush: { trunk: 0x5a3a1e, canopy: 0x2f6b25, log: 0x6b4426 },
  winter: { trunk: 0x4a3220, canopy: 0x1e4a35, log: 0x5a3a1e, top: 0xf4f8fb },
  coast: { trunk: 0x6f6a62, canopy: 0x8a857c, log: 0xb5a488 },
};

/** Trees, boulders, logs and snowdrifts, sized from the obstacle's sprite. */
export function buildObstacle(type: ObstacleType, biome: Biome, wPx: number, hPx: number): THREE.Object3D {
  const c = OBSTACLE_COLORS[biome];
  const g = new THREE.Group();
  if (type === 'tree' && biome === 'winter') {
    const trunk = mesh(cyl(0.35, 1.2), toon(c.trunk));
    trunk.position.y = 0.6;
    g.add(trunk);
    [2.2, 1.7, 1.15].forEach((r, i) => {
      const tier = outlined(mesh(cone(r, 2), toon(c.canopy)));
      tier.position.y = 1.6 + i * 1.1;
      const snow = mesh(cone(r * 0.55, 0.8), toon(c.top!));
      snow.position.y = 1.0;
      tier.add(snow);
      g.add(tier);
    });
    g.userData.canopy = true;
  } else if (type === 'tree') {
    const trunk = outlined(mesh(cyl(0.45, 2.2), toon(c.trunk)));
    trunk.position.y = 1.1;
    g.add(trunk);
    for (const [x, y, z, r] of [[0, 3, 0, 1.9], [0.8, 3.4, -0.5, 1.2], [-0.7, 3.3, 0.6, 1.1]]) {
      const leaf = outlined(mesh(sphere(r), toon(c.canopy)));
      leaf.position.set(x, y, z);
      g.add(leaf);
    }
    g.userData.canopy = true;
  } else if (type === 'rock') {
    const r = u(wPx / 2 - 4);
    const rock = outlined(mesh(geo(`rock:${r}`, () => new THREE.DodecahedronGeometry(r, 0)), toon(c.canopy)));
    rock.scale.set(1, 0.7, 1);
    rock.position.y = r * 0.55;
    g.add(rock);
  } else if (type === 'log' || type === 'logV') {
    const long = u(Math.max(wPx, hPx));
    const r = u(Math.min(wPx, hPx)) / 2;
    const log = outlined(mesh(cyl(r, long), toon(c.log)));
    log.rotation.set(type === 'logV' ? Math.PI / 2 : 0, 0, type === 'log' ? Math.PI / 2 : 0);
    log.position.y = r;
    g.add(log);
    if (c.top) {
      const snow = mesh(geo(`box:${long}:${r}`, () => new THREE.BoxGeometry(long * 0.95, r * 0.4, r * 1.2)), toon(c.top), false);
      if (type === 'logV') snow.rotation.y = Math.PI / 2;
      snow.position.y = r * 1.9;
      g.add(snow);
    }
  } else {
    const drift = outlined(mesh(sphere(1), toon(0xf4f8fb)));
    drift.scale.set(u(wPx) / 2, 0.8, u(hPx) / 2);
    drift.position.y = 0.2;
    g.add(drift);
  }
  return g;
}

const SHOT_COLORS: Record<string, number> = {
  seed: 0xb6e36b,
  kauri: 0xc89a58,
  frost: 0xbfe9ff,
  paua: 0x3fd0a8,
  hail: 0xdff4ff,
  pebble: 0x9a948c,
  quill: 0x3b2c1f,
  boomerang: 0x6b8e23,
  huhu: 0x3b2a1a,
};

export function buildProjectile(texture: string): THREE.Object3D {
  const color = SHOT_COLORS[texture] ?? 0xffffff;
  const m = mesh(sphere(0.2), toon(color), false);
  if (texture === 'quill' || texture === 'frost') m.scale.set(2, 0.5, 0.5);
  if (texture === 'boomerang') m.scale.set(1.6, 0.4, 1.6);
  m.position.y = 0.9;
  const g = new THREE.Group();
  g.add(m);
  return g;
}

const PICKUP_COLORS: Record<PickupKind, number> = { honey: 0xe8a317, feather: 0x6fd0ff, crate: 0xff7a3a };

export function buildPickup(kind: PickupKind): THREE.Object3D {
  const g = new THREE.Group();
  const color = PICKUP_COLORS[kind];
  const shape =
    kind === 'crate'
      ? geo('crate', () => new THREE.BoxGeometry(0.9, 0.9, 0.9))
      : kind === 'honey'
        ? cyl(0.45, 0.8)
        : geo('feather', () => new THREE.ConeGeometry(0.3, 1.2, 8));
  const item = outlined(mesh(shape, new THREE.MeshToonMaterial({ color, emissive: color, emissiveIntensity: 0.35 })));
  item.position.y = 0.9;
  const glow = mesh(geo('pickupGlow', () => new THREE.CircleGeometry(1, 24)), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35 }), false);
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.03;
  g.add(item, glow);
  g.userData.spin = item;
  return g;
}

export function buildPortal(): THREE.Object3D {
  const g = new THREE.Group();
  const ring = mesh(geo('portalRing', () => new THREE.TorusGeometry(1.6, 0.25, 12, 40)), new THREE.MeshToonMaterial({ color: 0x7a4cff, emissive: 0x3fd0c8, emissiveIntensity: 0.6 }));
  ring.position.y = 1.9;
  const core = mesh(geo('portalCore', () => new THREE.CircleGeometry(1.4, 32)), new THREE.MeshBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide }), false);
  core.position.y = 1.9;
  g.add(ring, core);
  g.userData.spin = ring;
  return g;
}
