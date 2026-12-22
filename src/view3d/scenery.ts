import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Biome } from '../config/chapters';
import { createRng } from '../systems/rng';
import type { MapDescription } from '../view/types';
import { PX_PER_UNIT } from './coords';
import { ring, scatter, waveHeight, type Blocker } from './placement';

const u = (px: number) => px / PX_PER_UNIT;

/** Per-map look: sky, light and colours. */
export const LOOK: Record<Biome, { top: number; horizon: number; hemi: [number, number, number]; sun: [number, number] }> = {
  bush: { top: 0x5fb3f0, horizon: 0xcfeeff, hemi: [0xf2fbff, 0x3f5a2a, 2.1], sun: [0xfff0cf, 2.3] },
  winter: { top: 0x7fb2dc, horizon: 0xe9f3fb, hemi: [0xffffff, 0x9fb7cc, 2.0], sun: [0xeef6ff, 2.0] },
  coast: { top: 0x48aee8, horizon: 0xd9f1ff, hemi: [0xfff6e0, 0xc2a46a, 2.1], sun: [0xfff0c8, 2.4] },
};

interface Piece {
  geo: THREE.BufferGeometry;
  color: number;
  at?: [number, number, number];
  scale?: [number, number, number];
  rot?: [number, number, number];
}

/** Several coloured shapes baked into one vertex-coloured geometry, so many copies can be one instanced draw. */
function baked(pieces: Piece[]): THREE.BufferGeometry {
  const geos = pieces.map((p) => {
    const g = (p.geo.index ? p.geo.toNonIndexed() : p.geo.clone()) as THREE.BufferGeometry;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...(p.at ?? [0, 0, 0])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(p.rot ?? [0, 0, 0]))),
      new THREE.Vector3(...(p.scale ?? [1, 1, 1])),
    );
    g.applyMatrix4(m);
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', g.getAttribute('position'));
    out.setAttribute('normal', g.getAttribute('normal'));
    const c = new THREE.Color(p.color);
    const n = g.getAttribute('position').count;
    out.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
    return out;
  });
  return mergeGeometries(geos, false)!;
}

let gradient: THREE.DataTexture | null = null;
function toonVC(): THREE.MeshToonMaterial {
  if (!gradient) {
    gradient = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
    gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
    gradient.needsUpdate = true;
  }
  return new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradient });
}

/** Many copies of one shape in one draw call. */
function instanced(geo: THREE.BufferGeometry, placements: { x: number; z: number; s?: number; y?: number; rot?: number }[], cast = false): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, toonVC(), placements.length);
  const m = new THREE.Matrix4();
  placements.forEach((p, i) => {
    const s = p.s ?? 1;
    m.compose(new THREE.Vector3(p.x, p.y ?? 0, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.rot ?? 0, 0)), new THREE.Vector3(s, s, s));
    mesh.setMatrixAt(i, m);
  });
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  return mesh;
}

// --- Shapes ---

const sphere = new THREE.SphereGeometry(1, 12, 8);
const cone = new THREE.ConeGeometry(1, 1, 8);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 8);
const ico = new THREE.IcosahedronGeometry(1, 0);

const fern = () =>
  baked(
    Array.from({ length: 7 }, (_, i) => ({
      geo: cone,
      color: i % 2 ? 0x3f8a2e : 0x4fa03a,
      scale: [0.18, 1.1, 0.05] as [number, number, number],
      at: [Math.cos((i / 7) * Math.PI * 2) * 0.35, 0.35, Math.sin((i / 7) * Math.PI * 2) * 0.35] as [number, number, number],
      rot: [Math.sin((i / 7) * Math.PI * 2) * 1.0, 0, -Math.cos((i / 7) * Math.PI * 2) * 1.0] as [number, number, number],
    })),
  );
const grass = (color: number) =>
  baked([0, 1, 2, 3].map((i) => ({ geo: cone, color, scale: [0.06, 0.55, 0.06] as [number, number, number], at: [(i - 1.5) * 0.08, 0.27, (i % 2) * 0.08] as [number, number, number], rot: [0, 0, (i - 1.5) * 0.25] as [number, number, number] })));
const ponga = () =>
  baked([
    { geo: cyl, color: 0x4a3324, scale: [0.18, 3.2, 0.18], at: [0, 1.6, 0] },
    ...Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return { geo: cone, color: 0x3a7a2a, scale: [0.25, 1.9, 0.06] as [number, number, number], at: [Math.cos(a) * 0.8, 3.2, Math.sin(a) * 0.8] as [number, number, number], rot: [Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25] as [number, number, number] };
    }),
  ]);
const edgeTree = (canopy: number) =>
  baked([
    { geo: cyl, color: 0x4e3320, scale: [0.4, 2.2, 0.4], at: [0, 1.1, 0] },
    { geo: sphere, color: canopy, scale: [2.0, 1.7, 2.0], at: [0, 3.2, 0] },
    { geo: sphere, color: canopy, scale: [1.3, 1.2, 1.3], at: [0.9, 3.8, -0.4] },
  ]);
const pine = (snow: boolean) =>
  baked([
    { geo: cyl, color: 0x4a3220, scale: [0.3, 1.2, 0.3], at: [0, 0.6, 0] },
    ...[2.0, 1.5, 1.0].map((r, i) => ({ geo: cone, color: 0x1e4a35, scale: [r, 2, r] as [number, number, number], at: [0, 1.7 + i * 1.1, 0] as [number, number, number] })),
    ...(snow ? [2.0, 1.5, 1.0].map((r, i) => ({ geo: cone, color: 0xf4f8fb, scale: [r * 0.5, 0.7, r * 0.5] as [number, number, number], at: [0, 2.4 + i * 1.1, 0] as [number, number, number] })) : []),
  ]);
const mountain = () =>
  baked([
    { geo: cone, color: 0x7f93a8, scale: [1, 1, 1], at: [0, 0.5, 0] },
    { geo: cone, color: 0xf4f8fb, scale: [0.38, 0.38, 0.38], at: [0, 0.81, 0] },
  ]);
const hill = (color: number) => baked([{ geo: sphere, color, scale: [1, 0.35, 1] }]);
const snowRock = () => baked([{ geo: ico, color: 0x8a9099, scale: [0.6, 0.4, 0.5], at: [0, 0.15, 0] }, { geo: sphere, color: 0xf4f8fb, scale: [0.45, 0.15, 0.38], at: [0, 0.42, 0] }]);
const shell = () => baked([{ geo: cone, color: 0xf3e3d0, scale: [0.18, 0.12, 0.18], at: [0, 0.06, 0], rot: [0, 0, 0.3] }, { geo: sphere, color: 0xe8b8a0, scale: [0.06, 0.06, 0.06], at: [0.05, 0.12, 0] }]);
const flax = () =>
  baked(Array.from({ length: 6 }, (_, i) => ({ geo: cone, color: i % 2 ? 0x55722e : 0x6b8a3a, scale: [0.1, 1.5, 0.04] as [number, number, number], at: [Math.cos(i) * 0.1, 0.7, Math.sin(i) * 0.1] as [number, number, number], rot: [Math.sin(i * 1.1) * 0.4, i, Math.cos(i * 1.1) * 0.4] as [number, number, number] })));
const seaweed = () => baked([{ geo: sphere, color: 0x4a5a22, scale: [0.5, 0.05, 0.18], at: [0, 0.03, 0] }, { geo: sphere, color: 0x5d6e2a, scale: [0.35, 0.05, 0.12], at: [0.3, 0.04, 0.12], rot: [0, 0.7, 0] }]);

// --- Water ---

/** A plane whose vertices bob in waves every frame. */
class Water {
  readonly mesh: THREE.Mesh;
  private base: Float32Array;

  constructor(width: number, depth: number, segX: number, segZ: number, color: number, opacity: number) {
    const g = new THREE.PlaneGeometry(width, depth, segX, segZ);
    g.rotateX(-Math.PI / 2);
    this.base = (g.getAttribute('position').array as Float32Array).slice();
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, transparent: opacity < 1, opacity, roughness: 0.25, metalness: 0.05, flatShading: true }));
    this.mesh.receiveShadow = true;
  }

  update(t: number): void {
    const pos = this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const ox = this.mesh.position.x;
    const oz = this.mesh.position.z;
    for (let i = 0; i < arr.length; i += 3) arr[i + 1] = this.base[i + 1] + waveHeight(this.base[i] + ox, this.base[i + 2] + oz, t, 0.22);
    pos.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}

/** A wavy white strip along a line of constant z (foam at the water's edge). */
class Foam {
  readonly mesh: THREE.Mesh;
  private base: Float32Array;

  constructor(width: number) {
    const g = new THREE.PlaneGeometry(width, 0.7, Math.round(width), 1);
    g.rotateX(-Math.PI / 2);
    this.base = (g.getAttribute('position').array as Float32Array).slice();
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }));
  }

  update(t: number): void {
    const pos = this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) arr[i + 2] = this.base[i + 2] + Math.sin(this.base[i] * 0.4 + t * 0.003) * 0.35;
    pos.needsUpdate = true;
  }
}

export interface Scenery {
  group: THREE.Group;
  /** 1 = all decoration, 0.5 = half (low quality). Edges stay complete. */
  setDensity(f: number): void;
  /** Per frame: animates water; `tideLevel` 0..1 moves the tide. */
  update(time: number, tideLevel: number | null): void;
}

/** Everything that makes a map look like a place: sky, decoration, edges, water. Purely visual. */
export function buildScenery(map: MapDescription): Scenery {
  const group = new THREE.Group();
  const rng = createRng(map.width * 7 + map.height + map.biome.length * 101);
  const W = u(map.width);
  const H = u(map.height);
  const look = LOOK[map.biome];

  // Sky dome: a gradient from the horizon colour to the top colour.
  const sky = new THREE.SphereGeometry(320, 24, 12);
  const top = new THREE.Color(look.top);
  const hor = new THREE.Color(look.horizon);
  const pos = sky.getAttribute('position');
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const c = hor.clone().lerp(top, Math.max(0, pos.getY(i) / 320) ** 0.6);
    cols.set([c.r, c.g, c.b], i * 3);
  }
  sky.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const dome = new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  dome.position.set(W / 2, -40, H / 2);
  group.add(dome);

  // What decoration must keep clear of: obstacles and the kiwi's start.
  const blockers: Blocker[] = map.obstacles.map((o) => ({ x: u(o.x), z: u(o.y), r: u(Math.max(o.w, o.h)) / 2 }));
  const start = { x: W / 2, z: H / 2, r: 6 };
  const inside = { x0: 1, z0: 1, x1: W - 1, z1: H - 1 };
  const places = (n: number, gap: number, area = inside) =>
    scatter(n, rng, area, blockers, gap, start).map((p) => ({ ...p, rot: rng() * Math.PI * 2, s: 0.8 + rng() * 0.5 }));
  const nearEdge = (pts: { x: number; z: number }[], band: number) => pts.filter((p) => p.x < band || p.z < band || p.x > W - band || p.z > H - band);

  const waters: (Water | Foam)[] = [];
  let tide: { water: Water; foam: Foam; depth: number } | null = null;

  if (map.biome === 'bush') {
    group.add(instanced(fern(), places(70, 2.5)), instanced(grass(0x5a9a3a), places(110, 1.5)));
    group.add(instanced(ponga(), nearEdge(places(60, 4), 7), true));
    group.add(instanced(edgeTree(0x2f6b25), ring(rng, W, H, 1.5, 9, 4).map((p) => ({ ...p, s: 0.9 + rng() * 0.6, rot: rng() * 6 })), true));
    group.add(instanced(edgeTree(0x3d7d2e), ring(rng, W, H, 6, 14, 5).map((p) => ({ ...p, s: 1 + rng() * 0.7, rot: rng() * 6 })), true));
    group.add(instanced(hill(0x2d5a22), ring(rng, W, H, 30, 70, 16).map((p) => ({ ...p, s: 14 + rng() * 14 }))));
    ground(group, W, H, 0x2a4a20);
  } else if (map.biome === 'winter') {
    group.add(instanced(snowRock(), places(30, 3), true), instanced(grass(0xc9a85a), places(60, 2)));
    group.add(instanced(pine(true), nearEdge(places(40, 4), 8), true));
    group.add(instanced(pine(true), ring(rng, W, H, 1.5, 12, 4).map((p) => ({ ...p, s: 0.9 + rng() * 0.6 })), true));
    // Far enough out that even the widest base (scale 55 → radius 55) stays clear of the arena.
    group.add(instanced(mountain(), ring(rng, W, H, 90, 170, 30).map((p) => ({ ...p, s: 30 + rng() * 25 }))));
    ground(group, W, H, 0xdde7ef);
  } else {
    group.add(instanced(shell(), places(50, 2)), instanced(seaweed(), places(30, 2, { x0: 1, z0: H * 0.6, x1: W - 1, z1: H - 1 })));
    group.add(instanced(flax(), nearEdge(places(60, 3), 8), true));
    const sides = { north: true, south: false, west: true, east: true };
    group.add(instanced(flax(), ring(rng, W, H, 1.5, 8, 3, sides).map((p) => ({ ...p, s: 1 + rng() * 0.6 })), true));
    group.add(instanced(hill(0xe0c88c), ring(rng, W, H, 8, 30, 10, sides).map((p) => ({ ...p, s: 8 + rng() * 10 }))));
    ground(group, W, H, 0xd9c48f, true);
    // The sea beyond the bottom edge, and the tide that comes in from it over the arena.
    const sea = new Water(W * 5, 90, 120, 30, 0x2f8fb3, 0.95);
    sea.mesh.position.set(W / 2, -0.15, H + 45);
    const shoreFoam = new Foam(W * 5);
    shoreFoam.mesh.position.set(W / 2, 0.02, H + 0.3);
    group.add(sea.mesh, shoreFoam.mesh);
    waters.push(sea, shoreFoam);
    const depth = u(map.floodDepth);
    const water = new Water(W + 40, depth, 60, 16, 0x3a9cc4, 0.6);
    const foam = new Foam(W + 40);
    group.add(water.mesh, foam.mesh);
    tide = { water, foam, depth };
  }

  const decor = group.children.filter((c): c is THREE.InstancedMesh => (c as THREE.InstancedMesh).isInstancedMesh);
  const full = decor.map((m) => m.count);
  return {
    group,
    setDensity(f) {
      decor.forEach((m, i) => (m.count = Math.max(1, Math.round(full[i] * f))));
    },
    update(time, tideLevel) {
      for (const w of waters) w.update(time);
      if (tide) {
        const level = tideLevel ?? 0;
        // Slides up out of the sea: fully below the bottom edge at low tide.
        // Above the deepest wave trough (amplitude 0.22), so the sand never shows through the water.
        tide.water.mesh.position.set(W / 2, 0.3, H + tide.depth / 2 - tide.depth * level);
        tide.water.mesh.visible = level > 0.001;
        tide.water.update(time);
        tide.foam.mesh.position.set(W / 2, 0.36, H - tide.depth * level);
        tide.foam.mesh.visible = level > 0.001;
        tide.foam.update(time);
      }
    },
  };
}

/** A wide ground under and around the arena (the arena itself has its own textured ground on top). */
function ground(group: THREE.Group, W: number, H: number, color: number, openSouth = false): void {
  const g = new THREE.Mesh(new THREE.PlaneGeometry(W * 6, openSouth ? H * 3 : H * 6), new THREE.MeshToonMaterial({ color }));
  g.rotation.x = -Math.PI / 2;
  g.position.set(W / 2, -0.05, openSouth ? H / 2 - H : H / 2);
  g.receiveShadow = true;
  group.add(g);
}
