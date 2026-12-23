import * as THREE from 'three';
import type { Biome } from '../config/chapters';
import { createRng } from '../systems/rng';
import type { MapDescription, ObstacleType } from '../view/types';
import { model } from './assets';
import { MOOD } from './atmosphere';
import { PX_PER_UNIT } from './coords';
import { buildObstacle } from './models';
import { geo } from './materials';
import { mergeStatic } from './merge';
import { cardMaterial, groundMaterial } from './pbr';
import { ring, scatter, type Blocker } from './placement';
import { dress } from './sculpted';
import { glowworms, lavaPool, leafShape } from './terrain';
import { iceTexture, SHORE, waterMaterial } from './water';
import { plumes, pool, waterfall, type Plume } from './waterworks';

const u = (px: number) => px / PX_PER_UNIT;

interface Place {
  x: number;
  z: number;
  s?: number;
  y?: number;
  rot?: number;
}

/** One of the sculpted obstacles, sized to the game's; the simple shape if its model is missing. */
export function sculptedObstacle(type: ObstacleType, biome: Biome, w: number, h: number, id: number): THREE.Object3D {
  const W = u(w);
  const H = u(h);
  const pick = (): [string, [number, number, number], number, number] => {
    const turn = (id * 2.399) % (Math.PI * 2);
    if (type === 'tree') {
      if (biome === 'autumn') return [`beech${(id % 3) + 1}`, [1.0, 1.02 + (id % 5) * 0.05, 1.0], turn, 0];
      if (biome === 'fiord') return [`rimu${(id % 2) + 1}`, [1.12, 1.16 + (id % 4) * 0.07, 1.12], turn, 0];
      if (biome === 'swamp') return [`swamptree${(id % 2) + 1}`, [1.22, 1.16 + (id % 4) * 0.08, 1.22], turn, 0.05];
      if (biome === 'winter') return ['pine', [1.35, 1.25 + (id % 4) * 0.09, 1.35], turn, 0];
      return [id % 3 === 0 ? 'tree2' : 'tree1', [1.38, 1.26 + (id % 5) * 0.06, 1.38], turn, 0];
    }
    if (type === 'rock') {
      const r = W / 2;
      if (biome === 'caves') return id % 3 === 0 ? ['caverock', [r * 1.12, r * 1.3, r * 1.12], turn, r * 0.5] : [`stalagmite${(id % 2) + 1}`, [r * 1.12, r * (1.05 + (id % 4) * 0.12), r * 1.12], turn, r * 0.3];
      if (biome === 'volcano') return id % 3 === 0 ? ['basalt', [r * 0.98, r * (0.9 + (id % 4) * 0.12), r * 0.98], turn, 0.1] : [`lavarock${(id % 2) + 1}`, [r * 1.1, r * 1.15, r * 1.1], turn, r * 0.45];
      if (biome === 'geysers') return [`sinter${(id % 2) + 1}`, [r * 1.08, r * (1.05 + (id % 3) * 0.15), r * 1.08], turn, r * 0.4];
      if (biome === 'fiord') return ['fiordrock', [r * 1.12, r * (1.05 + (id % 3) * 0.12), r * 1.12], turn, r * 0.4];
      if (biome === 'desert') return id % 4 === 0 ? ['hoodoo', [r * 0.98, r * 0.78, r * 0.98], turn, r * 0.5] : [`redrock${(id % 2) + 1}`, [r * 1.08, r * (0.95 + (id % 3) * 0.14), r * 1.08], turn, r * 0.45];
      if (biome === 'coast') return ['seastack', [r * 1.1, r * (1.0 + (id % 3) * 0.25), r * 1.1], turn, r * 0.35];
      return [biome === 'winter' ? 'snowrock' : `rock${(id % 3) + 1}`, [r * 1.12, r * 1.05, r * 1.12], turn, r * 0.4];
    }
    if (type === 'drift') return ['drift', [W / 2 * 1.12, 1.25, H / 2 * 1.15], 0, 0.25];
    const long = Math.max(W, H);
    const thick = Math.min(W, H) / 2;
    // A ridge of rock, long and low.
    if (biome === 'caves') return ['caverock', [long / 1.75, thick * 1.35, thick * 1.2], type === 'logV' ? Math.PI / 2 : 0, thick * 0.5];
    const log = biome === 'coast' || biome === 'geysers' ? 'driftlog' : biome === 'swamp' ? 'swamplog' : biome === 'desert' ? 'timber' : 'log';
    return [log, [long / 3.6, thick / 0.45, thick / 0.45], type === 'logV' ? Math.PI / 2 : id % 2 ? Math.PI : 0, thick * 0.82];
  };
  const [name, scale, turn, y] = pick();
  const src = model(name);
  if (!src) {
    const o = buildObstacle(type, biome, w, h, id);
    mergeStatic(o);
    return o;
  }
  const g = new THREE.Group();
  const m = src.clone(true);
  const materials = dress(m, 0.35, biome === 'volcano' ? 'ember' : 'lantern');
  if (biome === 'desert') for (const x of materials) x.color.copy(type === 'rock' ? SANDSTONE : DRIFTWOOD);
  if (biome === 'volcano' && (type === 'log' || type === 'logV')) for (const x of materials) x.color.setRGB(0.16, 0.13, 0.12); // burnt
  m.scale.set(...scale);
  m.rotation.y = turn;
  m.position.y = y;
  if (biome === 'winter' && (type === 'log' || type === 'logV')) snowCap(m);
  g.add(m);
  if (type === 'tree') {
    g.userData.canopy = true;
    // Only the crown fades when someone walks beneath it; the trunk stays solid.
    g.userData.leaves = materials.filter((x) => x.name !== 'solid');
  }
  return g;
}

/** Redder than the sand around it, so it stands out. */
const SANDSTONE = new THREE.Color(1.0, 0.56, 0.37);
const DRIFTWOOD = new THREE.Color(0.72, 0.56, 0.46);

/** Fresh snow lying along the top of something. */
function snowCap(o: THREE.Object3D): void {
  o.traverse((c) => {
    const m = (c as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (!m) return;
    const before = m.onBeforeCompile.bind(m);
    m.onBeforeCompile = (s, r) => {
      before(s, r);
      s.fragmentShader = s.fragmentShader.replace(
        'float roughnessFactor = roughness;',
        'float roughnessFactor = roughness;',
      ).replace('#include <lights_physical_fragment>', `
        { vec3 wn = inverseTransformDirection(normal, viewMatrix); float sn = smoothstep(0.35, 0.65, wn.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.85, 0.94), sn); }
        #include <lights_physical_fragment>`);
    };
    m.customProgramCacheKey = () => 'solid-rim-snow';
  });
}

/** Splits places into square cells, each its own draw, so everything out of view can be skipped. */
function cells(places: Place[], size = 20): Place[][] {
  const by = new Map<string, Place[]>();
  for (const p of places) {
    const k = `${Math.floor(p.x / size)},${Math.floor(p.z / size)}`;
    const c = by.get(k);
    if (c) c.push(p);
    else by.set(k, [p]);
  }
  return [...by.values()];
}

/** Many copies of a sculpted model: one draw call per material and cell. */
function many(name: string, places: Place[], cast: boolean, lit: 'ember' | 'lantern' = 'lantern', tint?: THREE.Color): THREE.InstancedMesh[] {
  const src = model(name);
  if (!src || !places.length) return [];
  const root = src.clone(true);
  const materials = dress(root, 0.25, lit);
  if (tint) for (const x of materials) x.color.copy(tint);
  root.updateMatrixWorld(true);
  const parts: THREE.Mesh[] = [];
  root.traverse((o) => (o as THREE.Mesh).isMesh && parts.push(o as THREE.Mesh));
  return cells(places).flatMap((cell) => parts.map((p) => instances(p.geometry, p.material, cell, cast, p.matrixWorld)));
}

function instances(geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], places: Place[], cast: boolean, local = new THREE.Matrix4()): THREE.InstancedMesh {
  const inst = new THREE.InstancedMesh(geometry, material, places.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  places.forEach((p, i) => {
    const s = p.s ?? 1;
    q.setFromEuler(new THREE.Euler(0, p.rot ?? 0, 0));
    inst.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, p.y ?? 0, p.z), q, new THREE.Vector3(s, s, s)).multiply(local));
  });
  inst.castShadow = cast;
  inst.receiveShadow = true;
  return inst;
}

/** A clump of bent grass blades: bush grass, golden tussock, coastal flax. */
function tuft(rng: () => number, blades: number, height: number, width: number, colors: [number, number], bend: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const a = new THREE.Color(colors[0]);
  const b = new THREE.Color(colors[1]);
  const seg = 3;
  for (let i = 0; i < blades; i++) {
    const dir = rng() * Math.PI * 2;
    const h = height * (0.55 + rng() * 0.6);
    const r0 = rng() * height * 0.16;
    const lean = bend * (0.35 + rng() * 0.9);
    const [c, s] = [Math.cos(dir), Math.sin(dir)];
    const shade = 0.7 + rng() * 0.6;
    const start = pos.length / 3;
    for (let j = 0; j <= seg; j++) {
      const t = j / seg;
      const out = r0 + Math.sin(t * lean) * h * 0.75;
      const y = (Math.sin(t * Math.PI * 0.5) * 0.35 + t * 0.65) * h * Math.cos(lean * 0.55 * t);
      const w = width * (1 - t * 0.92);
      const k = a.clone().lerp(b, t).multiplyScalar(shade * (0.45 + 0.75 * t));
      for (const e of [-1, 1]) {
        pos.push(c * out - s * w * e, y, s * out + c * w * e);
        nor.push(c * 0.45, 0.85, s * 0.45);
        col.push(k.r, k.g, k.b);
        uv.push(0.5, 0.5);
      }
      if (j < seg) {
        const v = start + j * 2;
        idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

function tufts(geometry: THREE.BufferGeometry, places: Place[]): THREE.InstancedMesh[] {
  const mat = cardMaterial('frond', 0.2);
  mat.map = null;
  mat.alphaTest = 0;
  mat.alphaToCoverage = false;
  return cells(places).map((cell) => instances(geometry, mat, cell, false));
}

/** Single leaves on the ground, in every colour of autumn. */
function fallenLeaves(places: Place[]): THREE.InstancedMesh {
  const m = instances(leafShape(), LITTER, places, false);
  places.forEach((_, i) => m.setColorAt(i, LITTER_COLORS[(i * 7) % LITTER_COLORS.length]));
  return m;
}
/** Lily pads, and a flower here and there. */
function lilyPads(places: Place[]): THREE.InstancedMesh {
  const m = instances(
    geo('lilyPad', () => {
      const g = new THREE.CircleGeometry(1, 18, 0.25, 5.85).rotateX(-Math.PI / 2);
      const p = g.getAttribute('position');
      for (let i = 1; i < p.count; i++) p.setY(i, 0.05 + 0.03 * Math.sin(i * 1.9));
      g.computeVertexNormals();
      return g;
    }), PAD, places, false);
  places.forEach((_, i) => m.setColorAt(i, PAD_COLORS[(i * 5) % PAD_COLORS.length]));
  return m;
}
const PAD = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, side: THREE.DoubleSide });
const PAD_COLORS = [0x4c6a1e, 0x5e7d28, 0x3c5a1c, 0x74822c, 0x6a5a24].map((c) => new THREE.Color(c));
const LITTER = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide });
const LITTER_COLORS = [0xc8701c, 0xa03c14, 0xd89a2a, 0x7c2c12, 0xb8861e, 0x8a5a1c].map((c) => new THREE.Color(c));

export interface Scenery {
  group: THREE.Group;
  /** 1 = all decoration, 0.5 = half (low quality). Edges stay complete. */
  setDensity(f: number): void;
  /** Per frame: `tideLevel` 0..1 moves the tide. */
  update(time: number, tideLevel: number | null): void;
}

/** Everything that makes a map look like a place: ground, undergrowth, the surrounding forest, ice and water. Purely visual. */
export function buildScenery(map: MapDescription): Scenery {
  const group = new THREE.Group();
  const rng = createRng(map.width * 7 + map.height + map.biome.length * 101);
  const W = u(map.width);
  const H = u(map.height);
  const mood = MOOD[map.biome];

  // Ground, wide enough to run on past the arena into the mist.
  const M = 70;
  const fallback = { bush: 0x33391f, winter: 0xdde7ef, coast: 0xc2a878, autumn: 0x5a4424, caves: 0x1c2430, volcano: 0x2a2220, geysers: 0xa89c88, fiord: 0x2f3a34, swamp: 0x2c3320, desert: 0xd2a066 }[map.biome];
  const mat = groundMaterial(map.biome, 13, { w: W, h: H }, mood.ground) ?? new THREE.MeshStandardMaterial({ color: fallback, roughness: 1 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(W + M * 2, H + M * 2).rotateX(-Math.PI / 2), mat);
  ground.position.set(W / 2, 0, H / 2);
  ground.receiveShadow = true;
  group.add(ground);

  const flat = [
    ...[...map.ice, ...map.rockPools].map((e) => ({ x: u(e.x), z: u(e.y), r: u(Math.max(e.rx, e.ry)) })),
    ...map.piles.map((p) => ({ x: u(p.x), z: u(p.y), r: u(p.r) })),
    ...map.lamps.map((p) => ({ x: u(p.x), z: u(p.y), r: 1 })),
    ...map.vents.map((p) => ({ x: u(p.x), z: u(p.y), r: 2 })),
    ...map.pools.map((p) => ({ x: u(p.x), z: u(p.y), r: u(p.r) * 1.05 })),
    ...map.cracks.flatMap((c) => c.path.map((p) => ({ x: u(p.x), z: u(p.y), r: u(c.width) + 0.6 }))),
  ];
  const blockers: Blocker[] = [...map.obstacles.map((o) => ({ x: u(o.x), z: u(o.y), r: u(Math.max(o.w, o.h)) / 2 })), ...flat];
  const start = { x: W / 2, z: H / 2, r: 4 };
  const inside = { x0: 1, z0: 1, x1: W - 1, z1: H - 1 };
  const places = (n: number, gap: number, s0 = 0.8, s1 = 1.3, area = inside): Place[] =>
    scatter(n, rng, area, blockers, gap, start).map((p) => ({ ...p, rot: rng() * 6.28, s: s0 + rng() * (s1 - s0) }));
  const nearEdge = (pts: Place[], band: number) => pts.filter((p) => p.x < band || p.z < band || p.x > W - band || p.z > H - band);
  const around = (inner: number, outer: number, gap: number, s0: number, s1: number, sides?: { north: boolean; south: boolean; west: boolean; east: boolean }): Place[] =>
    ring(rng, W, H, inner, outer, gap, sides).map((p) => ({ ...p, rot: rng() * 6.28, s: s0 + rng() * (s1 - s0) }));
  // Undergrowth crowding the feet of trees and rocks, so nothing looks dropped onto the ground.
  const feet = (per: number, s0: number, s1: number, reach = 0.5): Place[] =>
    map.obstacles.flatMap((o) =>
      Array.from({ length: per }, () => {
        const a = rng() * 6.28;
        const r = 1 + rng() * reach;
        return { x: u(o.x) + Math.cos(a) * (o.type === 'tree' ? 1.0 : u(o.w) / 2) * r, z: u(o.y) + Math.sin(a) * (o.type === 'tree' ? 1.0 : u(o.h) / 2) * r, rot: rng() * 6.28, s: s0 + rng() * (s1 - s0) };
      }),
    );
  const decor: THREE.InstancedMesh[] = [];
  const add = (...ms: THREE.InstancedMesh[]) => {
    for (const m of ms) {
      group.add(m);
      decor.push(m);
    }
  };
  const edge = (...ms: THREE.InstancedMesh[]) => ms.forEach((m) => group.add(m));
  let tide: { water: THREE.Mesh; depth: number } | null = null;
  const sun = new THREE.Vector3(...mood.sunAt);

  if (map.biome === 'bush') {
    const grass = tuft(rng, 26, 0.85, 0.035, [0x24380f, 0x6f8f33], 0.9);
    add(...tufts(grass, [...places(420, 0.8, 0.7, 1.5), ...feet(5, 0.7, 1.3)]));
    add(...many('fern', [...places(90, 1.6, 1.0, 1.9), ...feet(3, 0.9, 1.5)], true));
    add(...many('rock2', places(26, 2, 0.12, 0.34).map((p) => ({ ...p, y: 0.04 })), true));
    edge(...many('ponga', [...nearEdge(places(60, 4), 4), ...around(1.5, 7, 6, 0.9, 1.4)], true));
    edge(...many('fern', around(0.3, 6, 1.6, 1.0, 1.9), false));
    edge(...many('bigtree', [...around(3, 9, 6.5, 0.85, 1.15), ...around(10, 22, 7, 1.0, 1.4)], true));
    edge(...many('rock1', around(1.0, 5, 9, 0.8, 1.7), true));
    edge(...many('log', around(2, 6, 17, 1.0, 1.7).map((p) => ({ ...p, y: 0.35 })), true));
  } else if (map.biome === 'winter') {
    const tussock = tuft(rng, 34, 0.95, 0.03, [0x6b4a1c, 0xd8b368], 1.05);
    add(...tufts(tussock, [...places(110, 1.8, 0.6, 1.25), ...feet(2, 0.6, 1.0)]));
    add(...many('snowrock', places(26, 3, 0.18, 0.5).map((p) => ({ ...p, y: 0.05 })), true));
    edge(...many('pine', [...nearEdge(places(40, 4, 0.7, 1.1), 5), ...around(1.2, 7, 3.2, 0.9, 1.6), ...around(7, 22, 4.6, 1.1, 2.0)], true));
    edge(...many('snowrock', around(0.8, 4, 6, 0.9, 2.0), true));
  } else if (map.biome === 'autumn') {
    const grass = tuft(rng, 24, 0.7, 0.032, [0x4a3a12, 0xc49a3c], 0.95);
    const litter = scatter(1500, rng, inside, [], 0.3, start).concat(ring(rng, W, H, 0, 9, 1.1));
    add(...cells(litter.map((p) => ({ ...p, y: 0.03 + rng() * 0.05, rot: rng() * 6.28, s: 0.34 + rng() * 0.4 }))).map(fallenLeaves));
    add(...tufts(grass, [...places(220, 1.1, 0.7, 1.4), ...feet(4, 0.6, 1.2)]));
    add(...many('fern', places(26, 2.4, 0.8, 1.3), true));
    add(...many('rock2', places(18, 2.5, 0.12, 0.32).map((p) => ({ ...p, y: 0.04 })), true));
    edge(...many('stump', [...nearEdge(places(26, 5, 0.7, 1.1), 5), ...around(0.8, 6, 10, 0.8, 1.3)], true));
    edge(...many('leafpile', around(0.8, 5, 5.5, 0.8, 1.5), false));
    edge(...many('bigbeech', [...around(3, 9, 6.5, 0.8, 1.1), ...around(10, 22, 7, 0.95, 1.3)], true));
    edge(...many('beech2', around(2, 6, 9, 0.8, 1.1), true));
    edge(...many('rock1', around(1.0, 5, 11, 0.8, 1.6), true));
    edge(...many('log', around(2, 6, 17, 1.0, 1.7).map((p) => ({ ...p, y: 0.35 })), true));
  } else if (map.biome === 'caves') {
    add(...many('caverock', places(90, 1.8, 0.10, 0.34).map((p) => ({ ...p, y: 0.03 })), true));
    add(...many('mushrooms', [...places(34, 2.4, 0.22, 0.5), ...feet(1, 0.2, 0.42)], false));
    edge(...many('stalagmite1', [...nearEdge(places(40, 3, 0.35, 0.8), 4), ...around(0.8, 5, 3, 0.9, 1.9), ...around(6, 18, 5, 1.6, 3.4)], true));
    edge(...many('stalagmite2', [...around(1.5, 6, 4.5, 0.9, 2.2), ...around(8, 20, 7, 2, 4)], true));
    edge(...many('caverock', around(0.5, 8, 4, 1.2, 3.2), true));
    edge(...many('mushrooms', around(0.5, 7, 6, 0.8, 1.7), false));
    // Glow-worms: thick on the walls around the hall, scattered over its floor.
    const worms = [
      ...ring(rng, W, H, 0.5, 20, 0.75).map((p) => ({ ...p, y: 0.4 + rng() * rng() * 9 })),
      ...scatter(420, rng, inside, [], 0.5, start).map((p) => ({ ...p, y: 0.08 + rng() * 0.2 })),
      ...map.obstacles.flatMap((o) => Array.from({ length: 9 }, () => ({ x: u(o.x) + (rng() - 0.5) * u(o.w) * 1.05, z: u(o.y) + (rng() - 0.2) * u(o.h) * 0.7, y: 0.4 + rng() * 2.2 }))),
    ];
    group.add(glowworms(worms));
  } else if (map.biome === 'volcano') {
    const dry = tuft(rng, 18, 0.55, 0.026, [0x1a1210, 0x5a4438], 1.0);
    add(...tufts(dry, places(80, 2.2, 0.6, 1.2)));
    add(...many('lavarock1', places(110, 1.6, 0.08, 0.30).map((p) => ({ ...p, y: 0.03 })), true));
    edge(...many('charred', [...nearEdge(places(18, 6, 0.8, 1.1), 3), ...around(1.5, 8, 7, 0.9, 1.6)], true));
    edge(...many('basalt', [...around(1.2, 5, 4.5, 0.9, 1.7), ...around(7, 20, 6, 1.6, 3.4)], true, 'ember'));
    edge(...many('lavarock2', around(0.8, 7, 4.5, 0.9, 2.2), true));
    for (const p of around(4, 13, 13, 3.2, 6)) {
      const pool = lavaPool(p.s!, p.s! * 0.75);
      pool.position.set(p.x, 0.04, p.z);
      group.add(pool);
    }
  } else if (map.biome === 'geysers') {
    const dry = tuft(rng, 24, 0.7, 0.026, [0x5a4a22, 0xcdb468], 1.0);
    add(...tufts(dry, [...places(120, 1.6, 0.6, 1.3), ...feet(2, 0.5, 0.9)]));
    add(...many('sinter1', places(90, 1.7, 0.07, 0.26).map((p) => ({ ...p, y: 0.02 })), true));
    edge(...many('deadtree', [...nearEdge(places(20, 5, 0.8, 1.2), 4), ...around(1.5, 9, 7, 0.9, 1.7)], true));
    edge(...many('sinter2', [...around(1, 6, 5, 0.8, 2), ...around(8, 20, 7, 1.6, 3.6)], true));
    edge(...many('sinter1', around(0.8, 7, 6, 0.7, 1.8), true));
    edge(...tufts(dry, around(0.4, 14, 1.5, 0.8, 1.7)));
    // More pools beyond the edge, and steam over everything hot.
    const steam: Plume[] = map.vents.map((v) => ({ x: u(v.x), z: u(v.y) - 0.2, w: 2.6, h: 4.2 }));
    for (const p of map.pools) if (p.kind === 'hot') for (const dx of [-0.35, 0.4]) steam.push({ x: u(p.x + dx * p.r), z: u(p.y) - 0.3 + dx, w: 4, h: 5 });
    for (const [i, p] of around(5, 14, 11, 3, 5.5).entries()) {
      const m = pool(i % 3 === 2 ? 'mud' : 'hot', p.s!, { sky: mood.fog, sun });
      m.position.x = p.x;
      m.position.z = p.z;
      group.add(m);
      if (i % 3 < 2) steam.push({ x: p.x, z: p.z, w: 6, h: 8 });
    }
    group.add(plumes(steam, 0xf6faf8, 0.42, 1.1));
  } else if (map.biome === 'fiord') {
    const land = { north: false, south: false, west: true, east: true };
    const grass = tuft(rng, 26, 0.8, 0.034, [0x16280e, 0x4f7436], 0.95);
    add(...tufts(grass, [...places(260, 1.0, 0.7, 1.5), ...feet(4, 0.7, 1.3)]));
    add(...many('fern', [...places(60, 1.9, 0.9, 1.7), ...feet(2, 0.8, 1.4)], true));
    add(...many('fiordrock', places(50, 1.9, 0.08, 0.32).map((p) => ({ ...p, y: 0.03 })), true));
    edge(...many('ponga', [...nearEdge(places(26, 5, 0.8, 1.2, { ...inside, z1: H * 0.8 }), 4), ...around(1.5, 6, 8, 0.9, 1.4, land)], true));
    edge(...many('rimu1', around(2, 9, 5.5, 0.9, 1.4, land), true));
    edge(...many('rimu2', around(8, 20, 6, 1.1, 1.7, land), true));
    edge(...many('fern', [...around(0.4, 5, 1.8, 1, 1.8, land), ...ring(rng, W, H, 0.4, 2.2, 2.2, { north: true, south: false, west: false, east: false }).map((p) => ({ ...p, rot: rng() * 6.28, s: 1 + rng() * 0.8 }))], false));
    // The wall of the fiord along the north, with water coming down between its buttresses.
    const wall: Place[] = [];
    const falls: { x: number; w: number }[] = [];
    let n = 0;
    for (let x = -34; x < W + 34; n++) {
      const s = 1.15 + rng() * 0.45;
      wall.push({ x: x + 5.6 * s, z: -5.2 - rng() * 1.8, s, y: -0.4, rot: (rng() - 0.5) * 0.24 });
      x += 11.2 * s;
      if (n % 2) {
        const w = 2.2 + rng() * 2.6;
        falls.push({ x: x + w * 0.25, w });
        x += w * 0.5;
      }
    }
    edge(...many('cliff', wall, true));
    edge(...many('cliff', Array.from({ length: 14 }, (_, i) => ({ x: -30 + i * 14, z: -17 - rng() * 4, s: 2 + rng() * 0.7, y: -0.5, rot: (rng() - 0.5) * 0.4 })), false));
    for (const side of [-1, 1]) edge(...many('cliff', Array.from({ length: 6 }, (_, i) => ({ x: side < 0 ? -21 - rng() * 4 : W + 21 + rng() * 4, z: i * 16, s: 1.8 + rng() * 0.6, y: -0.5, rot: (-side * Math.PI) / 2 + (rng() - 0.5) * 0.3 })), false));
    const spray: Plume[] = [];
    for (const { x, w } of falls) {
      const fall = waterfall(w * 1.3, 13);
      fall.position.set(x, 0, -4.4);
      group.add(fall);
      const basin = pool('puddle', w * 1.05, { sky: 0x9fb8c4, sun });
      basin.position.x = x;
      basin.position.z = -2.4;
      group.add(basin);
      for (const dx of [-0.3, 0.3]) spray.push({ x: x + dx * w, y: 0, z: -1.9, w: w * 1.7, h: 4 });
    }
    group.add(plumes(spray, 0xe4f0f4, 0.62, 2.2));
    // The fiord itself, black and choppy, along the south.
    const water = new THREE.Mesh(new THREE.PlaneGeometry(W + M * 2, M).rotateX(-Math.PI / 2), waterMaterial({ deep: 0x04141c, shallow: 0x173a42, sky: 0x4f6a78, sun, opacity: 0.97, foam: 0.9, depth: M }));
    water.position.set(W / 2, 0.06, H + M / 2 - 0.4 - SHORE);
    group.add(water);
    edge(...many('fiordrock', Array.from({ length: 26 }, () => ({ x: -8 + rng() * (W + 16), z: H + 1.2 + rng() * rng() * 16, s: 0.7 + rng() * 1.7, rot: rng() * 6.28, y: 0.1 })), true));
  } else if (map.biome === 'swamp') {
    const grass = tuft(rng, 26, 0.95, 0.034, [0x1c260c, 0x6a7a30], 0.95);
    const shore = (per: number, s0: number, s1: number) =>
      map.pools.flatMap((p) =>
        Array.from({ length: Math.round((p.r / 50) * per) }, () => {
          const a = rng() * 6.28;
          const d = u(p.r) * (0.98 + rng() * 0.16);
          return { x: u(p.x) + Math.cos(a) * d, z: u(p.y) + Math.sin(a) * d, rot: rng() * 6.28, s: s0 + rng() * (s1 - s0) };
        }),
      ).filter((p) => map.obstacles.every((o) => Math.hypot(p.x - u(o.x), p.z - u(o.y)) > u(Math.max(o.w, o.h)) / 2));
    add(...tufts(grass, [...places(300, 1.0, 0.7, 1.5), ...feet(5, 0.7, 1.3), ...shore(9, 0.7, 1.4)]));
    add(...many('fern', [...places(46, 2, 0.9, 1.6), ...feet(1, 0.8, 1.3)], true));
    add(...many('cattail', [...shore(2.2, 0.55, 0.95), ...places(16, 3, 0.6, 0.9)], true));
    edge(...many('cattail', [...nearEdge(places(30, 3, 0.8, 1.1), 4), ...around(0.6, 9, 2.4, 0.8, 1.4)], true));
    edge(...many('swamptree1', [...nearEdge(places(14, 6, 0.8, 1), 2.5), ...around(2, 8, 6, 1.0, 1.4)], true));
    edge(...many('bigswamp', [...around(4, 10, 8, 0.9, 1.2), ...around(11, 22, 8, 1.05, 1.5)], true));
    edge(...many('fern', around(0.4, 6, 2.4, 1.0, 1.8), false));
    edge(...many('swamplog', around(2, 6, 14, 1.0, 1.7).map((p) => ({ ...p, y: 0.35 })), true));
    const more = around(5, 14, 9, 3, 5.5);
    for (const p of more) {
      const m = pool('bog', p.s!, { sky: 0x93a878, sun });
      m.position.x = p.x;
      m.position.z = p.z;
      group.add(m);
    }
    const pads: Place[] = [...map.pools.map((p) => ({ x: u(p.x), z: u(p.y), r: u(p.r) })), ...more.map((p) => ({ x: p.x, z: p.z, r: p.s! }))].flatMap(({ x, z, r }) =>
      Array.from({ length: Math.round(r * 3.4) }, () => {
        const a = rng() * 6.28;
        const d = Math.sqrt(rng()) * r * 0.84;
        return { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, y: 0.07 + rng() * 0.02, rot: rng() * 6.28, s: 0.22 + rng() * 0.3 };
      }),
    );
    edge(...cells(pads).map(lilyPads));
  } else if (map.biome === 'desert') {
    const wreck = { x: W * 0.56, z: -4.2, s: 1.35, rot: 0.16, y: 0.1 };
    const open = (p: Place) => Math.hypot((p.x - wreck.x) * 0.55, p.z - wreck.z) > 5 + (p.s ?? 1) * 0.8;
    const dry = tuft(rng, 22, 0.62, 0.024, [0x6a4c22, 0xd0ac62], 1.05);
    const cooked = tuft(rng, 16, 0.42, 0.03, [0x5c5a2e, 0x9c9a5a], 0.8);
    add(...tufts(dry, [...places(120, 1.8, 0.6, 1.3), ...feet(2, 0.5, 1.0)]));
    add(...tufts(cooked, places(70, 2.2, 0.7, 1.4)));
    add(...many('redrock1', places(80, 1.8, 0.07, 0.26).map((p) => ({ ...p, y: 0.02 })), true, 'lantern', SANDSTONE));
    add(...many('cactus2', [...places(30, 3, 0.8, 1.25), ...feet(1, 0.9, 1.5, 0.35)], true));
    edge(...many('cactus1', [...nearEdge(places(24, 5, 0.85, 1.15), 3.5), ...around(1.2, 9, 6, 1.0, 1.8)].filter(open), true));
    edge(...many('redrock2', [...around(1, 7, 5.5, 0.8, 2.2), ...around(9, 20, 9, 2, 4)].filter(open), true, 'lantern', SANDSTONE));
    edge(...many('hoodoo', [...around(3, 9, 11, 1.1, 2.0), ...around(11, 22, 10, 2.2, 3.6)].filter(open), true, 'lantern', SANDSTONE));
    edge(...tufts(dry, around(0.4, 12, 1.7, 0.8, 1.6)));
    edge(...many('dune', [...around(7, 12, 8, 6, 9), ...around(16, 34, 10, 10, 17)].filter(open).map((p) => ({ ...p, y: -0.12 * p.s! })), false));
    edge(...many('arch', [{ x: W * 0.12, z: -7, s: 1.5, rot: 0.25, y: 0.4 }, { x: W + 9, z: H * 0.3, s: 1.4, rot: -1.2, y: 0.4 }, { x: -9, z: H * 0.72, s: 1.4, rot: 1.35, y: 0.4 }], true, 'lantern', SANDSTONE));
    // What is left of the smugglers' ship, far from any sea.
    edge(...many('wreck', [wreck], true));
  } else {
    const sides = { north: true, south: false, west: true, east: true };
    const flax = tuft(rng, 30, 1.7, 0.06, [0x2c3a16, 0x90a24c], 0.95);
    const marram = tuft(rng, 30, 0.85, 0.022, [0x5c5a26, 0xc9bd74], 1.1);
    add(...tufts(marram, [...places(190, 1.4, 0.7, 1.5, { ...inside, z1: H * 0.68 }), ...feet(3, 0.6, 1.1)]));
    add(...many('seastack', places(70, 2.2, 0.08, 0.26).map((p) => ({ ...p, y: 0.02 })), true));
    edge(...tufts(flax, [...nearEdge(places(50, 3, 0.8, 1.2, { ...inside, z1: H * 0.7 }), 5), ...around(0.6, 9, 1.5, 0.9, 1.7, sides)]));
    edge(...tufts(marram, around(0.4, 16, 1.0, 0.8, 1.6, sides)));
    edge(...many('seastack', [...around(2, 9, 6, 0.9, 2.6, sides), ...Array.from({ length: 13 }, () => ({ x: rng() * W, z: H + 5 + rng() * 22, s: 1 + rng() * 2.2, rot: rng() * 6.28, y: -0.2 }))], true));
    edge(...many('driftlog', around(1.5, 7, 13, 0.7, 1.3, sides).map((p) => ({ ...p, y: 0.3 })), true));
    // The sea beyond the bottom edge, and the tide that comes in from it over the arena.
    const look = { deep: 0x04323d, shallow: 0x2f8f92, sky: 0x9cc6cf, sun };
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(W + M * 2, M).rotateX(-Math.PI / 2), waterMaterial({ ...look, opacity: 0.97, foam: 1, depth: M }));
    sea.position.set(W / 2, 0.06, H + M / 2 - 0.6 - SHORE);
    const depth = u(map.floodDepth) + SHORE;
    const water = new THREE.Mesh(new THREE.PlaneGeometry(W + M * 2, depth + 1).rotateX(-Math.PI / 2), waterMaterial({ ...look, opacity: 0.74, foam: 1, depth: depth + 1 }));
    group.add(sea, water);
    tide = { water, depth };
  }

  for (const e of map.ice) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(2.14, 2.14).rotateX(-Math.PI / 2),
      new THREE.MeshPhysicalMaterial({ map: iceTexture(), transparent: true, roughness: 0.16, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.5 }),
    );
    m.scale.set(u(e.rx), 1, u(e.ry));
    m.position.set(u(e.x), 0.03, u(e.y));
    m.receiveShadow = true;
    group.add(m);
  }
  for (const p of map.pools) {
    const m = pool(p.kind, u(p.r), { sky: map.biome === 'fiord' ? 0x9fb8c4 : map.biome === 'swamp' ? 0x93a878 : 0xc4dade, sun });
    m.position.x = u(p.x);
    m.position.z = u(p.y);
    group.add(m);
  }
  for (const e of map.rockPools) {
    const bed = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x17302d, roughness: 0.6 }));
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), waterMaterial({ deep: 0x07434a, shallow: 0x3f9c93, sky: 0x9cc6cf, sun, opacity: 0.85, foam: 0.35, depth: 2.4, round: true }));
    bed.scale.set(u(e.rx), 1, u(e.ry));
    pool.scale.copy(bed.scale);
    bed.position.set(u(e.x), 0.015, u(e.y));
    pool.position.set(u(e.x), 0.05, u(e.y));
    group.add(bed, pool);
    const n = Math.round((u(e.rx) + u(e.ry)) * 3.2);
    edge(
      ...many('seastack', Array.from({ length: n }, (_, i) => {
        const a = (i / n) * 6.283 + rng() * 0.25;
        return { x: u(e.x) + Math.cos(a) * u(e.rx) * (1 + rng() * 0.05), z: u(e.y) + Math.sin(a) * u(e.ry) * (1 + rng() * 0.05), s: 0.16 + rng() * 0.26, rot: rng() * 6.28, y: 0.03 };
      }), true),
    );
  }

  // Instances are placed at random, so drawing only the first half thins them evenly.
  for (const m of decor) shuffle(m, rng);
  const full = decor.map((m) => m.count);
  return {
    group,
    setDensity(f) {
      decor.forEach((m, i) => (m.count = Math.max(1, Math.round(full[i] * f))));
    },
    update(_time, tideLevel) {
      if (!tide) return;
      const level = tideLevel ?? 0;
      // Slides up out of the sea: fully below the bottom edge at low tide.
      tide.water.position.set(W / 2, 0.1, H + (tide.depth + 1) / 2 - SHORE - (tide.depth - SHORE) * level);
      tide.water.visible = level > 0.001;
    },
  };
}

function shuffle(m: THREE.InstancedMesh, rng: () => number): void {
  const a = new THREE.Matrix4();
  const b = new THREE.Matrix4();
  for (let i = m.count - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    m.getMatrixAt(i, a);
    m.getMatrixAt(j, b);
    m.setMatrixAt(i, b);
    m.setMatrixAt(j, a); // colours stay where they are: which leaf has which doesn't matter
  }
}
