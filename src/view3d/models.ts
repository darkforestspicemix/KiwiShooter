import * as THREE from 'three';
import type { PickupKind } from '../config/balance';
import { MARK_COLOR, type MarkKind, type PropKind } from '../view/types';
import type { Biome } from '../config/chapters';
import type { ObstacleType } from '../view/types';
import { PX_PER_UNIT } from './coords';
import { geo, outlined, toon } from './materials';
import { model } from './assets';
import { glow, glowMap } from './glow';
import { SHARED } from './pbr';
import { dress } from './sculpted';
import { leafShape } from './terrain';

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
  autumn: { trunk: 0x5a3a1e, canopy: 0xc9701c, log: 0x6b4426 },
  caves: { trunk: 0x3a4658, canopy: 0x4a586c, log: 0x3e4a5c },
  volcano: { trunk: 0x2a2220, canopy: 0x3a302c, log: 0x1c1614 },
  geysers: { trunk: 0x8a7a62, canopy: 0xb8a88c, log: 0xb5a488 },
  fiord: { trunk: 0x3a2a1c, canopy: 0x24502c, log: 0x3c2a1c },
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
  seed: 0xa8e04a,
  kauri: 0xffa84a,
  frost: 0xbfe9ff,
  paua: 0x3fd0a8,
  hail: 0xdff4ff,
  pebble: 0x9a948c,
  quill: 0x3b2c1f,
  boomerang: 0x6b8e23,
  huhu: 0x3b2a1a,
  leaf: 0xff9a2a,
  glowbolt: 0x3fc4ff,
  fireball: 0xff6a1e,
  spore: 0xd070ff,
  mudball: 0xd8863a,
  wave: 0x46b8ff,
  echo: 0x8fe8ff,
  web: 0xe8f0fa,
};

/** The light a shot gives off (muzzle flash, trail). */
export const shotColor = (texture: string): number => SHOT_COLORS[texture] ?? 0xffffff;

const LONG = new Set(['seed', 'frost', 'quill', 'huhu']);

/** A shot: a bright core in a streak of light. Enemy shots burn red, so they're easy to tell apart. */
export function buildProjectile(texture: string, hostile = false): THREE.Object3D {
  if (texture === 'web') return webShot();
  const base = SHOT_COLORS[texture] ?? 0xffffff;
  const g = new THREE.Group();
  const long = LONG.has(texture);
  const core = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>(
    geo<THREE.BufferGeometry>(long ? 'shotLong' : 'shotRound', () => (long ? new THREE.ConeGeometry(0.13, 0.95, 8).rotateZ(-Math.PI / 2) : new THREE.IcosahedronGeometry(0.22, 1))),
    new THREE.MeshStandardMaterial({ color: base, roughness: 0.35, emissive: hostile ? 0xff3a18 : base, emissiveIntensity: hostile ? 0.9 : 1.4 }),
  );
  if (texture === 'leaf') {
    core.geometry = leafShape();
    core.scale.setScalar(1.35);
    core.material.side = THREE.DoubleSide;
    g.userData.spinner = core;
  }
  if (texture === 'boomerang' || texture === 'paua') core.scale.set(1.7, 0.5, 1.7);
  const light = hostile ? 0xff4a20 : base;
  const halo = glow(light, hostile ? 1.5 : 1.3, 0.6);
  const trail = new THREE.Mesh(
    geo('shotTrail', () => new THREE.PlaneGeometry(1, 1).translate(-0.5, 0, 0).rotateX(-Math.PI / 2)),
    new THREE.MeshBasicMaterial({ map: trailTexture(), color: new THREE.Color(light).multiplyScalar(1.6), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  trail.scale.set(long ? 2.6 : 1.8, 1, 0.42);
  for (const m of [core, halo, trail]) m.position.y = 1.1;
  g.add(core, halo, trail);
  return g;
}

/** The shots the robotic arm turns into energy; the living ones (boomerang, beetles) stay what they are. */
const BOLTS = new Set(['seed', 'kauri', 'frost', 'paua', 'hail', 'leaf', 'glowbolt', 'fireball', 'mudball', 'wave', 'echo']);
export const isBolt = (texture: string): boolean => BOLTS.has(texture);

/** Not everything the arm fires is light: a ball of mud, dripping as it goes. */
function mudBall(): THREE.Object3D {
  const g = new THREE.Group();
  const mud = new THREE.MeshStandardMaterial({ color: 0x6e4322, roughness: 0.22, emissive: 0x3a1c08, emissiveIntensity: 0.7 });
  const blob = new THREE.Group();
  for (const [x, y, z, r] of [[0, 0, 0, 0.44], [0.12, 0.2, 0.18, 0.24], [-0.1, -0.12, -0.26, 0.26], [-0.62, 0.05, 0.08, 0.2], [-0.98, -0.02, -0.06, 0.12]]) {
    const m = mesh(sphere(1), mud);
    m.position.set(x, y, z);
    m.scale.setScalar(r);
    blob.add(m);
  }
  blob.position.y = 1.1;
  const halo = glow(0xffa050, 1.7, 0.35);
  halo.position.y = 1.1;
  g.add(blob, halo);
  return g;
}

/** A curl of water, wide enough to sweep several along. */
function waveShot(): THREE.Object3D {
  const g = new THREE.Group();
  const arc = (r: number, tube: number, span: number) => geo(`waveArc:${r}:${tube}`, () => new THREE.TorusGeometry(r, tube, 8, 24, span).rotateZ(-span / 2).rotateX(Math.PI / 2));
  const add = (geometry: THREE.BufferGeometry, color: THREE.Color, opacity: number, x: number, y: number, tall: number) => {
    const m = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    m.position.set(x, y, 0);
    m.scale.y = tall;
    g.add(m);
  };
  add(arc(0.98, 0.26, 2.3), new THREE.Color(0.05, 0.42, 0.85), 0.75, -0.72, 0.8, 2.2);
  add(arc(1.0, 0.17, 2.1), new THREE.Color(0.35, 1.2, 1.7), 0.85, -0.66, 1.1, 1.5);
  add(arc(1.04, 0.10, 2.2), new THREE.Color(2.2, 2.5, 2.7), 1, -0.66, 1.45, 1.2);
  const halo = glow(0x46b8ff, 3, 0.5);
  halo.position.y = 1;
  g.add(halo);
  return g;
}

/** Rings of sound, each wider than the last. */
function echoShot(): THREE.Object3D {
  const g = new THREE.Group();
  [0.42, 0.72, 1.02].forEach((r, i) => {
    const arc = geo(`echoArc:${r}`, () => new THREE.TorusGeometry(r, 0.055, 6, 24, 1.7).rotateZ(-0.85).rotateX(Math.PI / 2));
    const m = new THREE.Mesh(arc, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.5, 2.3).multiplyScalar(0.6 + 0.3 * i), transparent: true, opacity: 0.45 + 0.25 * i, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.set(-0.85 + i * 0.16, 1, 0);
    m.scale.y = 2.4;
    g.add(m);
  });
  const halo = glow(0x3cb8e0, 1.8, 0.22);
  halo.position.y = 1;
  g.add(halo);
  return g;
}

let webTex: THREE.CanvasTexture | null = null;
/** A spider's web, seen from above. */
function webTexture(): THREE.CanvasTexture {
  if (webTex) return webTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!;
  x.strokeStyle = 'white';
  x.translate(128, 128);
  const spokes = Array.from({ length: 11 }, (_, i) => ({ a: (i / 11) * Math.PI * 2 + Math.sin(i * 5) * 0.12, r: 112 + 14 * Math.sin(i * 3.1) }));
  x.lineWidth = 3.4;
  for (const { a, r } of spokes) x.stroke(new Path2D(`M0 0L${Math.cos(a) * r} ${Math.sin(a) * r}`));
  x.lineWidth = 2.6;
  for (let k = 1; k <= 6; k++) {
    x.beginPath();
    for (let i = 0; i <= 11; i++) {
      const [p, q] = [spokes[i % 11], spokes[(i + 1) % 11]];
      const d = (k / 6.6) * p.r;
      const e = (k / 6.6) * q.r;
      if (!i) x.moveTo(Math.cos(p.a) * d, Math.sin(p.a) * d);
      if (i < 11) x.quadraticCurveTo(((Math.cos(p.a) * d + Math.cos(q.a) * e) / 2) * 0.84, ((Math.sin(p.a) * d + Math.sin(q.a) * e) / 2) * 0.84, Math.cos(q.a) * e, Math.sin(q.a) * e); // sags between the spokes
    }
    x.stroke();
  }
  webTex = new THREE.CanvasTexture(c);
  webTex.anisotropy = 4;
  return webTex;
}

function webDisc(size: number, opacity: number): THREE.Mesh {
  const m = new THREE.Mesh(geo('webDisc', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ map: webTexture(), color: 0xf2f6ff, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }));
  m.scale.setScalar(size);
  return m;
}

/** A ball of sticky thread spreading into a net as it flies; edged in red like everything that hurts the kiwi. */
function webShot(): THREE.Object3D {
  const g = new THREE.Group();
  const net = new THREE.Group();
  net.add(webDisc(1.9, 1), webDisc(1.2, 0.9));
  net.children[1].rotation.set(0.5, 1, 0.3);
  const core = new THREE.Mesh(geo('webCore', () => new THREE.IcosahedronGeometry(0.2, 1)), new THREE.MeshStandardMaterial({ color: 0xf4f7ff, roughness: 0.6, emissive: 0xb8c4d8, emissiveIntensity: 0.7 }));
  net.add(core);
  const halo = glow(0xff5a30, 2.4, 0.5);
  for (const m of [net, halo]) m.position.y = 1;
  g.add(halo, net);
  g.userData.spinner = net;
  return g;
}

/** A jar of glow-worms with a wooden lid, standing on its base. */
function lantern(): THREE.Object3D {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x7a4a24, roughness: 0.7 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc89a48, roughness: 0.35, metalness: 0.8 });
  const turned = (name: string, pts: [number, number][], mat: THREE.Material) => g.add(mesh(geo(name, () => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 20)), mat));
  turned('lampBase', [[0, 0], [0.46, 0], [0.5, 0.06], [0.44, 0.16], [0.34, 0.2], [0, 0.2]], wood);
  turned('lampLid', [[0.34, 1.08], [0.44, 1.12], [0.42, 1.22], [0.2, 1.36], [0.07, 1.4], [0, 1.4]], wood);
  turned('lampBand', [[0.35, 0.18], [0.39, 0.2], [0.39, 0.26], [0.35, 0.28]], brass);
  const handle = mesh(geo('lampHandle', () => new THREE.TorusGeometry(0.2, 0.035, 8, 20)), brass);
  handle.position.y = 1.56;
  g.add(handle);
  const glass = new THREE.MeshStandardMaterial({ color: 0x2c9a58, transparent: true, opacity: 0.62, roughness: 0.08, emissive: 0x1cc850, emissiveIntensity: 0.7, depthWrite: false });
  turned('lampGlass', [[0.34, 0.24], [0.46, 0.45], [0.47, 0.8], [0.36, 1.08]], glass);
  const worm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 3, 1.3) });
  for (let i = 0; i < 6; i++) {
    const m = mesh(geo('lampWorm', () => new THREE.CapsuleGeometry(0.05, 0.12, 3, 8)), worm, false);
    m.position.set(Math.cos(i * 2.4) * 0.22, 0.4 + ((i * 0.37) % 0.55), Math.sin(i * 2.4) * 0.22);
    m.rotation.set(i, i * 2, 0.6);
    g.add(m);
  }
  return g;
}

/** Energy from the robotic arm: a white-hot core in a coloured hull, with a long streak behind it. */
export function buildBolt(texture: string): THREE.Object3D {
  if (texture === 'mudball') return mudBall();
  if (texture === 'wave') return waveShot();
  if (texture === 'echo') return echoShot();
  const c = new THREE.Color(shotColor(texture));
  const hsl = c.getHSL({ h: 0, s: 0, l: 0 });
  c.setHSL(hsl.h, Math.max(0.85, hsl.s), Math.min(0.58, hsl.l)); // pure light: stronger than the seed it stands for
  const size = texture === 'kauri' ? 0.72 : texture === 'hail' ? 0.8 : texture === 'fireball' ? 1.15 : 1;
  const g = new THREE.Group();
  const add = (m: THREE.Object3D) => (m.position.setY(1.1), g.add(m), m);
  const light = (color: THREE.Color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  if (texture === 'leaf') {
    // A whirling blade: two leaves of light, crossed.
    const blades = new THREE.Group();
    for (const [turn, gain] of [[0, 2.6], [Math.PI / 2, 1.5]]) {
      const b = new THREE.Mesh(leafShape(), light(c.clone().multiplyScalar(gain), 0.95));
      (b.material as THREE.MeshBasicMaterial).side = THREE.DoubleSide;
      b.rotation.y = turn;
      b.scale.setScalar(1.25);
      blades.add(b);
    }
    add(blades);
    g.userData.spinner = blades;
  } else if (texture === 'paua') {
    // A spinning disc that ricochets.
    const ring = new THREE.Mesh(geo('boltRing', () => new THREE.TorusGeometry(0.36, 0.075, 8, 28).rotateX(Math.PI / 2)), light(c.clone().multiplyScalar(3)));
    const disc = new THREE.Mesh(geo('boltDisc', () => new THREE.CircleGeometry(0.34, 28).rotateX(-Math.PI / 2)), light(c.clone().multiplyScalar(0.9), 0.6));
    add(ring);
    add(disc);
  } else {
    const capsule = () => new THREE.CapsuleGeometry(0.085, 0.95, 4, 10).rotateZ(Math.PI / 2);
    const hull = new THREE.Mesh(geo('boltHull', capsule), light(c.clone().multiplyScalar(2.2), 0.75));
    hull.scale.set(1.12, 2.1, 2.1);
    add(hull).scale.multiplyScalar(size);
    const core = new THREE.Mesh(geo('boltHull', capsule), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.2, 3.2).lerp(c.clone().multiplyScalar(3), 0.25) }));
    add(core).scale.multiplyScalar(size);
  }
  const halo = glow(c.getHex(), 2.1 * size, 0.75);
  add(halo);
  const trail = new THREE.Mesh(
    geo('shotTrail', () => new THREE.PlaneGeometry(1, 1).translate(-0.5, 0, 0).rotateX(-Math.PI / 2)),
    new THREE.MeshBasicMaterial({ map: trailTexture(), color: c.clone().multiplyScalar(2.4), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  trail.scale.set(3.8 * size, 1, 0.62 * size);
  add(trail);
  // A pool of its light on the ground.
  const pool = new THREE.Mesh(geo('boltPool', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ map: glowMap(), color: c, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  pool.scale.set(3.2 * size, 1, 2.2 * size);
  pool.position.y = 0.06;
  g.add(pool);
  return g;
}

let trailTex: THREE.CanvasTexture | null = null;
function trailTexture(): THREE.CanvasTexture {
  if (trailTex) return trailTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 16;
  const x = c.getContext('2d')!;
  const img = x.createImageData(64, 16);
  for (let i = 0; i < 64 * 16; i++) {
    const t = (i % 64) / 63;
    const v = Math.abs((Math.floor(i / 64) - 7.5) / 7.5);
    img.data.set([255, 255, 255, 255 * t * t * Math.max(0, 1 - v / (0.2 + 0.8 * t)) ** 1.5], i * 4);
  }
  x.putImageData(img, 0, 0);
  trailTex = new THREE.CanvasTexture(c);
  return trailTex;
}

const PICKUP_COLORS: Record<PickupKind, number> = { honey: 0xe8a317, feather: 0x4fc0ff, crate: 0xff7a3a };
const PICKUP_MODELS: Record<PickupKind, [string, number]> = { honey: ['honey', 1.45], feather: ['plume', 2.1], crate: ['crate', 1.35] };

export function buildPickup(kind: PickupKind): THREE.Object3D {
  const g = new THREE.Group();
  const color = PICKUP_COLORS[kind];
  const [name, size] = PICKUP_MODELS[kind];
  const src = model(name);
  const item = new THREE.Group();
  if (src) {
    const m = src.clone(true);
    for (const mat of dress(m, 1.6)) {
      mat.emissive.set(color);
      mat.emissiveIntensity = kind === 'feather' ? 0.55 : 0.10;
    }
    m.scale.setScalar(size);
    item.add(m);
  } else {
    const box = mesh(geo('crate', () => new THREE.BoxGeometry(0.9, 0.9, 0.9)), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35 }));
    box.position.y = 0.5;
    item.add(box);
  }
  const ring = mesh(geo('pickupRing', () => new THREE.RingGeometry(0.98, 1.08, 40)), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.8), transparent: true, opacity: 0.8, depthWrite: false }), false);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(item, ring);
  g.userData.spin = item;
  return g;
}

const PROP: Record<PropKind, { size: number; color: number; glow: number }> = {
  grub: { size: 1.25, color: 0xf0d9a4, glow: 0.16 },
  egg: { size: 1.15, color: 0xe6ead2, glow: 0.10 },
  nest: { size: 1.35, color: 0x6b4826, glow: 0 },
  burrow: { size: 1.45, color: 0x3c5226, glow: 0 },
  lantern: { size: 1.2, color: 0x7dffa0, glow: 0 },
  web: { size: 5.2, color: 0xffffff, glow: 0 },
};

/** Something a goal is about. Turned by its parent, so `userData.item` can sway on its own. */
export function buildProp(kind: PropKind): THREE.Object3D {
  const g = new THREE.Group();
  const { size, color, glow: shine } = PROP[kind];
  const src = model(kind);
  const item = new THREE.Group();
  if (kind === 'lantern') {
    const m = lantern();
    m.scale.setScalar(size);
    item.add(m);
    const halo = glow(color, 4.5, 0.4);
    halo.position.y = 0.9;
    halo.material.depthTest = false;
    const pool = new THREE.Mesh(geo('lampPool', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ map: glowMap(), color: 0x38c060, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    pool.scale.set(15, 1, 15);
    pool.position.y = 0.08;
    g.add(halo, pool);
  } else if (kind === 'web') {
    const under = webDisc(size, 0.9);
    under.position.y = 0.12;
    // The rest of it hangs over the one it caught.
    const over = webDisc(1, 0.95);
    over.geometry = geo('webHood', () => {
      const hood = new THREE.PlaneGeometry(1, 1, 16, 16).rotateX(-Math.PI / 2);
      const p = hood.getAttribute('position');
      for (let i = 0; i < p.count; i++) p.setY(i, Math.sqrt(Math.max(0, 1 - Math.min(1, (p.getX(i) ** 2 + p.getZ(i) ** 2) * 4) ** 1.6)));
      return hood;
    });
    over.scale.set(3.5, 3.1, 3.5);
    item.add(under, over);
  } else if (src) {
    const m = src.clone(true);
    for (const mat of dress(m, 1.3)) {
      mat.emissive.set(color);
      mat.emissiveIntensity = shine;
    }
    m.scale.setScalar(size);
    item.add(m);
  } else {
    const r = kind === 'nest' || kind === 'burrow' ? 1.5 : 0.4;
    const ball = mesh(geo(`prop${r}`, () => new THREE.SphereGeometry(r, 16, 10)), new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
    if (kind === 'nest') ball.scale.y = 0.25;
    item.add(ball);
  }
  g.add(item);
  if (kind === 'grub') {
    const halo = glow(0xffd98a, 2.6, 0.42);
    halo.position.y = 0.4;
    halo.material.depthTest = false;
    g.add(halo);
    g.userData.halo = halo;
  }
  g.userData.item = item;
  return g;
}

/** A ring of light on the ground, and for the wanted one a star over its head. Size 1: scaled to who it marks. */
export function buildMark(kind: MarkKind): THREE.Object3D {
  const g = new THREE.Group();
  const color = new THREE.Color(MARK_COLOR[kind]).multiplyScalar(2);
  const ring = mesh(geo('markRing', () => new THREE.RingGeometry(1.25, 1.42, 44)), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }), false);
  const fill = mesh(geo('markFill', () => new THREE.CircleGeometry(1.25, 44)), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.24, depthWrite: false }), false);
  for (const m of [ring, fill]) {
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.06;
  }
  g.add(ring, fill);
  return g;
}

/** A stone arch (or a plain ring) around a swirling pool of light. */
export function buildPortal(color = 0x3fd0c8): THREE.Object3D {
  const g = new THREE.Group();
  const src = model('portal');
  if (src) {
    const m = src.clone(true);
    dress(m, 1.2);
    m.rotation.y = -Math.PI / 2; // the arch faces +Z, toward the camera
    m.scale.setScalar(1.45);
    g.add(m);
  } else {
    const ring = mesh(geo('portalRing', () => new THREE.TorusGeometry(1.8, 0.3, 12, 40)), new THREE.MeshStandardMaterial({ color: 0x4a4f50, roughness: 0.9 }));
    ring.position.y = 1.9;
    g.add(ring);
  }
  const core = new THREE.Mesh(
    geo('portalCore', () => new THREE.PlaneGeometry(4, 4)),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: SHARED.uTime, uC: { value: new THREE.Color(color) } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform float uTime; uniform vec3 uC; void main() { float r = length(vUv); float a = atan(vUv.y, vUv.x);
        float s = sin(a * 3.0 + r * 9.0 - uTime * 2.2) * 0.5 + 0.5; s *= sin(a * 5.0 - r * 14.0 + uTime * 1.3) * 0.5 + 0.5;
        vec3 c = mix(uC * 0.45, uC * 1.35 + 0.06, s) + (uC * 0.7 + 0.3) * smoothstep(0.55, 0.0, r);
        gl_FragColor = vec4(c, smoothstep(0.92, 0.72, r) * (0.75 + 0.25 * s)); }`,
    }),
  );
  core.position.y = 2.15;
  core.scale.setScalar(1.26);
  const halo = glow(color, 10, 0.36);
  halo.material.depthTest = false; // or the ground would cut it off in a straight line
  halo.position.y = 2.3;
  g.add(core, halo);
  return g;
}
