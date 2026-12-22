import * as THREE from 'three';
import type { PickupKind } from '../config/balance';
import type { Biome } from '../config/chapters';
import type { ObstacleType } from '../view/types';
import { PX_PER_UNIT } from './coords';
import { geo, outlined, toon } from './materials';

/**
 * Scenery, shots, pickups and the portal, built from simple shapes. Characters live in characters.ts.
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

const OBSTACLE_COLORS: Record<Biome, { trunk: number; canopy: number; log: number; top?: number }> = {
  bush: { trunk: 0x5a3a1e, canopy: 0x2f6b25, log: 0x6b4426 },
  winter: { trunk: 0x4a3220, canopy: 0x1e4a35, log: 0x5a3a1e, top: 0xf4f8fb },
  coast: { trunk: 0x6f6a62, canopy: 0x8a857c, log: 0xb5a488 },
};

/** Trees, boulders, logs and snowdrifts, sized from the obstacle's sprite. */
export function buildObstacle(type: ObstacleType, biome: Biome, wPx: number, hPx: number, id = 0): THREE.Object3D {
  const c = OBSTACLE_COLORS[biome];
  const g = new THREE.Group();
  if (type === 'tree' && biome === 'winter') {
    const trunk = mesh(cyl(0.35, 1.2), toon(c.trunk));
    trunk.position.y = 0.6;
    g.add(trunk);
    [2.2, 1.7, 1.15].forEach((r, i) => {
      const tier = outlined(mesh(cone(r, 2), toon(c.canopy)));
      tier.position.y = 1.6 + i * 1.1;
      // Snow caps are siblings of the tiers (not children), so the whole pine can be merged.
      const snow = mesh(cone(r * 0.55, 0.8), toon(c.top!));
      snow.position.y = tier.position.y + 1.0;
      g.add(tier, snow);
    });
    g.userData.canopy = true;
  } else if (type === 'tree') {
    const trunk = outlined(mesh(cyl(0.45, 2.2), toon(c.trunk)));
    trunk.position.y = 1.1;
    g.add(trunk);
    // About a third of the bush trees are pōhutukawa: darker leaves and red blossoms.
    const pohutukawa = id % 3 === 0;
    const leafColor = pohutukawa ? 0x2b5a22 : c.canopy;
    for (const [x, y, z, r] of [[0, 3, 0, 1.9], [0.8, 3.4, -0.5, 1.2], [-0.7, 3.3, 0.6, 1.1]]) {
      const leaf = outlined(mesh(sphere(r), toon(leafColor)));
      leaf.position.set(x, y, z);
      g.add(leaf);
    }
    if (pohutukawa) {
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4;
        const yy = 0.4 + ((i * 37) % 10) / 12;
        const bloom = mesh(sphere(0.22), toon(0xd62828), false);
        bloom.position.set(Math.cos(a) * 1.7 * Math.sqrt(1 - yy * yy * 0.5), 3 + yy * 1.4, Math.sin(a) * 1.7 * Math.sqrt(1 - yy * yy * 0.5));
        g.add(bloom);
      }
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
