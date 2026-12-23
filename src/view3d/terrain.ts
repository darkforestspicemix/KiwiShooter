import * as THREE from 'three';
import type { MapDescription, TerrainView } from '../view/types';
import { model } from './assets';
import { PX_PER_UNIT } from './coords';
import { glow, glowMap } from './glow';
import { geo } from './materials';
import type { Particles } from './particles';
import { SHARED } from './pbr';
import { dress } from './sculpted';
import { Vents } from './waterworks';

/** What makes the new worlds move: lava, leaf piles, lantern mushrooms, glow-worms, falling rock. */

const u = (px: number) => px / PX_PER_UNIT;

const LAVA = /* glsl */ `
  uniform float uTime;
  float lh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float ln(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(lh(i), lh(i + vec2(1, 0)), f.x), mix(lh(i + vec2(0, 1)), lh(i + vec2(1, 1)), f.x), f.y); }
  vec3 lava(vec2 p, float heat) {
    vec2 q = p + vec2(ln(p * 0.9 + uTime * 0.12), ln(p * 0.9 - uTime * 0.10)) * 1.1;
    float n = ln(q * 1.3 + uTime * 0.05) * 0.6 + ln(q * 3.1 - uTime * 0.08) * 0.4;
    float crust = smoothstep(0.30, 0.62, n);
    vec3 hot = mix(vec3(3.2, 1.35, 0.22), vec3(1.7, 0.32, 0.03), crust);
    return mix(vec3(0.75, 0.09, 0.01), hot, heat) * (0.85 + 0.15 * sin(uTime * 2.0 + n * 9.0)); }`;

/** A crack along a path. `uHeat` 0: a dark split in the rock; 1: a stream of lava. */
function crack(path: { x: number; y: number }[], width: number): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  // Smooth the path, then lay a ribbon along it, wide enough for the glow at its sides.
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(u(p.x), 0, u(p.y))));
  const n = 40;
  const half = u(width) / 2;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = curve.getPoint(t);
    const d = curve.getTangent(t);
    for (const e of [-1, 1]) {
      pos.push(p.x - d.z * half * 2.6 * e, 0, p.z + d.x * half * 2.6 * e);
      uv.push(t, e);
    }
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uTime: SHARED.uTime, uHeat: { value: 0 } },
      vertexShader: 'varying vec2 vUv; varying vec2 vP; void main() { vUv = uv; vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; varying vec2 vP; uniform float uHeat; ${LAVA}
        void main() {
          float across = abs(vUv.y) * 2.6;
          float ends = smoothstep(0.0, 0.10, vUv.x) * smoothstep(1.0, 0.90, vUv.x);
          float rag = (ln(vP * 1.7) - 0.5) * 0.55 + (ln(vP * 5.0) - 0.5) * 0.25;
          float w = mix(0.20, 1.0, smoothstep(0.35, 1.0, uHeat)) * mix(0.35, 1.0, ends) ;
          float inside = smoothstep(0.07, -0.07, across + rag * w - w);
          float rim = smoothstep(0.42, 0.0, across + rag * w - w) * (1.0 - inside);
          vec3 rock = vec3(0.012, 0.007, 0.006);
          vec3 c = mix(rock, lava(vP, smoothstep(0.3, 1.0, uHeat)), smoothstep(0.0, 0.16, uHeat));
          float halo = pow(max(0.0, 1.0 - across / 2.6), 2.0) * ends * uHeat;
          vec3 add = vec3(1.0, 0.24, 0.03) * halo * (1.0 - inside) * (0.55 + 0.1 * sin(uTime * 3.0));
          float a = inside + rim * 0.75;
          gl_FragColor = vec4(c * inside + rock * rim * 0.75 + add, a); }`,
    }),
  );
  m.position.y = 0.035;
  m.renderOrder = 1;
  return m;
}

/** A still pool of lava, for beyond the arena's edge. */
export function lavaPool(rx: number, rz: number): THREE.Mesh {
  const m = new THREE.Mesh(
    geo('lavaPool', () => new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: SHARED.uTime, uR: { value: new THREE.Vector2(rx, rz) } },
      vertexShader: 'varying vec2 vUv; varying vec2 vP; uniform vec2 uR; void main() { vUv = uv * 2.0 - 1.0; vP = vUv * uR + modelMatrix[3].xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; varying vec2 vP; ${LAVA}
        void main() { float r = length(vUv) + (ln(vP * 0.7) - 0.5) * 0.35 + (ln(vP * 2.4) - 0.5) * 0.12; float a = smoothstep(0.86, 0.80, r);
          if (a < 0.01) discard; vec3 c = lava(vP * 0.7, smoothstep(0.85, 0.55, r)); gl_FragColor = vec4(c, a); }`,
    }),
  );
  m.scale.set(rx, 1, rz);
  m.position.y = 0.04;
  return m;
}

/** Thousands of glow-worms, twinkling each in its own time. */
export function glowworms(at: { x: number; y: number; z: number }[]): THREE.Points {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at.flatMap((p) => [p.x, p.y, p.z]), 3));
  g.setAttribute('aK', new THREE.Float32BufferAttribute(at.map((_, i) => (i * 0.618034) % 1), 1));
  const m = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: SHARED.uTime, uPx: { value: 900 } },
      vertexShader: `attribute float aK; uniform float uTime, uPx; varying float vA; varying float vK;
        void main() { vK = aK; vA = 0.45 + 0.55 * sin(uTime * (0.4 + aK) + aK * 90.0); vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv; gl_PointSize = (0.13 + 0.16 * fract(aK * 7.0)) * uPx * 1.45 / -mv.z; }`,
      fragmentShader: `varying float vA; varying float vK; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d);
        vec3 c = mix(vec3(0.10, 0.55, 1.5), vec3(0.20, 1.35, 1.25), step(0.7, fract(vK * 13.0))); gl_FragColor = vec4(c * (a * a + 1.6 * pow(a, 8.0)) * vA, 1.0); }`,
    }),
  );
  m.userData.worms = m.material;
  m.renderOrder = 4;
  return m;
}

const LEAF_COLORS = [0xf08a1c, 0xd8541a, 0xf6b52c, 0xa8371a, 0xc9761e].map((c) => new THREE.Color(c));

/** One leaf, a little folded along its middle. Lies flat, pointing along X. */
export const leafShape = (): THREE.BufferGeometry =>
  geo('leaf', () => {
    const g = new THREE.BufferGeometry();
    // prettier-ignore
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5,0,0, -0.2,0.07,0.2, 0.15,0.06,0.2, 0.55,0,0, 0.15,0.06,-0.2, -0.2,0.07,-0.2], 3));
    g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]);
    g.computeVertexNormals();
    return g;
  });

/** Leaves flying apart. Returns the object and how it moves, `t` from 0 to 1 over `ms`. */
export function leafBurst(n: number, ms: number): { obj: THREE.InstancedMesh; update: (t: number) => void } {
  const m = new THREE.InstancedMesh(leafShape(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide, emissive: 0x3a1604, emissiveIntensity: 0.6 }), n);
  m.frustumCulled = false;
  const bits = Array.from({ length: n }, (_, i) => {
    const a = Math.random() * 6.283;
    const v = 2.5 + Math.random() * 6;
    m.setColorAt(i, LEAF_COLORS[i % LEAF_COLORS.length]);
    return { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 4 + Math.random() * 6, spin: new THREE.Vector3(Math.random() * 9, Math.random() * 9, Math.random() * 9), s: 0.45 + Math.random() * 0.5, y: Math.random() * 0.8 };
  });
  const mat = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  return {
    obj: m,
    update: (t) => {
      const s = (t * ms) / 1000;
      bits.forEach((b, i) => {
        const slow = (1 - Math.exp(-2.6 * s)) / 2.6; // the air holds them back
        const y = Math.max(0.05, b.y + b.vy * slow - 2.2 * s * s);
        q.setFromEuler(y > 0.06 ? e.set(b.spin.x * s, b.spin.y * s, b.spin.z * s) : e.set(0, b.spin.y, 0));
        m.setMatrixAt(i, mat.compose(new THREE.Vector3(b.vx * slow, y, b.vz * slow), q, new THREE.Vector3().setScalar(b.s * Math.min(1, (1 - t) * 4))));
      });
      m.instanceMatrix.needsUpdate = true;
    },
  };
}

/** A zigzag of light along a path, seen from above. */
export function lightning(path: { x: number; y: number }[], color: number, from = 1.1): THREE.Mesh {
  const pts: THREE.Vector2[] = [new THREE.Vector2(u(path[0].x), u(path[0].y))];
  for (let i = 1; i < path.length; i++) {
    const a = pts[pts.length - 1].clone();
    const b = new THREE.Vector2(u(path[i].x), u(path[i].y));
    const steps = Math.max(from > 1.1 ? 5 : 3, Math.round(a.distanceTo(b) / 0.8));
    for (let k = 1; k <= steps; k++) {
      const p = a.clone().lerp(b, k / steps);
      if (k < steps) p.add(new THREE.Vector2(Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(1.1));
      pts.push(p);
    }
  }
  const first = pts.length - 1;
  const ribbon = (half: number, material: THREE.MeshBasicMaterialParameters) => {
    const pos: number[] = [];
    const idx: number[] = [];
    pts.forEach((p, i) => {
      const high = 1.1 + (from - 1.1) * Math.max(0, 1 - i / first); // down from where it starts
      const d = pts[Math.min(i + 1, first)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
      for (const e of [-half, half]) pos.push(p.x - d.y * e, high, p.y + d.x * e);
      if (i < first) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const r = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...material }));
    r.frustumCulled = false;
    r.userData.once = true; // drawn for this strike only
    return r;
  };
  const bright = new THREE.Color(color).multiplyScalar(4);
  if (from <= 1.1) return ribbon(0.09, { color: bright, blending: THREE.AdditiveBlending });
  // Struck from above: with a blue edge, and seen over whoever crowds round it.
  const m = ribbon(0.1, { color: new THREE.Color(5, 6, 7), depthTest: false });
  const edge = ribbon(0.24, { color: new THREE.Color(0.1, 0.75, 3), opacity: 0.8, depthTest: false });
  edge.renderOrder = 8;
  m.renderOrder = 9;
  m.add(edge);
  return m;
}

/** Something from above, ready to be dropped. Stands (or points) at y = 0. */
export function fallingRock(look: 'boulder' | 'stalactite', radius: number): THREE.Object3D {
  const g = new THREE.Group();
  const src = model(look === 'boulder' ? 'lavarock1' : 'stalactite');
  if (src) {
    const m = src.clone(true);
    dress(m, 0.8);
    m.scale.setScalar(look === 'boulder' ? radius * 0.42 : radius * 0.62);
    if (look === 'boulder') m.position.y = radius * 0.3;
    g.add(m);
  } else {
    const r = radius * 0.4;
    const m = new THREE.Mesh(geo('dropFallback', () => new THREE.DodecahedronGeometry(1, 0)), new THREE.MeshStandardMaterial({ color: 0x3a302c, roughness: 0.9 }));
    m.scale.set(r, look === 'boulder' ? r : r * 2, r);
    m.position.y = r;
    m.castShadow = true;
    g.add(m);
  }
  if (look === 'boulder') g.add(glow(0xff5a1c, radius * 2.2, 0.75));
  return g;
}

/** The moving parts of a map's terrain, driven by the snapshot. */
export class Terrain {
  readonly group = new THREE.Group();
  private cracks: { mesh: ReturnType<typeof crack>; mid: THREE.Vector3; heat: number; spots: THREE.Vector3[] }[];
  private piles: { obj: THREE.Object3D; size: number }[] = [];
  private lamps: { at: THREE.Vector3 }[];
  private vents: Vents | null = null;
  private time = 0;

  constructor(
    map: MapDescription,
    private lights: THREE.PointLight[],
  ) {
    this.cracks = map.cracks.map(({ path, width }) => {
      const mesh = crack(path, width);
      this.group.add(mesh);
      const spots = path.map((p) => new THREE.Vector3(u(p.x), 0.2, u(p.y)));
      return { mesh, mid: spots[Math.floor(spots.length / 2)], heat: 0, spots };
    });
    for (const p of map.piles) {
      const src = model('leafpile');
      const obj = src ? src.clone(true) : new THREE.Mesh(geo('pileFallback', () => new THREE.SphereGeometry(1.6, 14, 8, 0, 6.3, 0, 1.4)), new THREE.MeshStandardMaterial({ color: 0xc0641c, roughness: 1 }));
      if (src) dress(obj, 0.3);
      obj.position.set(u(p.x), 0, u(p.y));
      const size = (u(p.r) / 1.75) * 1.25;
      obj.rotation.y = p.x + p.y;
      this.group.add(obj);
      this.piles.push({ obj, size });
    }
    if (map.vents.length) this.group.add((this.vents = new Vents(map.vents)).group);
    this.lamps = map.lamps.map((p, i) => {
      const at = new THREE.Vector3(u(p.x), 0, u(p.y));
      const src = model('mushrooms');
      if (src) {
        const m = src.clone(true);
        dress(m, 0.6);
        m.position.copy(at);
        m.scale.setScalar(1.15 + (i % 3) * 0.2);
        m.rotation.y = i * 2.4;
        this.group.add(m);
      }
      const pool = new THREE.Mesh(geo('lampPool', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ map: glowMap(), color: 0x1a86d8, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false }));
      pool.scale.set(13, 1, 13);
      pool.position.set(at.x, 0.07, at.z);
      const halo = glow(0x46c4ff, 4.6, 0.4);
      halo.position.set(at.x, 1.0, at.z);
      this.group.add(pool, halo);
      return { at: at.setY(1.6) };
    });
  }

  /** `shots`: where the kiwi's own shots are; in the dark they carry light. */
  update(view: TerrainView, now: number, kiwi: THREE.Vector3, shots: { at: THREE.Vector3; color: number }[], sparks: Particles, smoke: Particles): void {
    const dt = Math.min(100, Math.max(0, now - this.time));
    this.time = now;
    view.heat?.forEach((h, i) => {
      const c = this.cracks[i];
      c.heat += (h - c.heat) * Math.min(1, dt / 160);
      c.mesh.material.uniforms.uHeat.value = c.heat;
      const near = c.mid.distanceTo(kiwi) < 34;
      if (!near || c.heat < 0.15 || Math.random() > (dt / 1000) * 26 * c.heat) return;
      const s = c.spots[Math.floor(Math.random() * c.spots.length)];
      sparks.burst({ n: 1, at: s, color: 0xff7a26, speed: 1.2, up: 3 + 4 * c.heat, size: 0.13, life: 1200, gain: 3, gravity: -0.4, drag: 0.6, spread: 1.3 }, now);
      if (c.heat > 0.8 && Math.random() < 0.25) smoke.burst({ n: 1, at: s, color: 0x2a201c, speed: 0.5, up: 1.4, size: 1.6, grow: 1.4, life: 1600, alpha: 0.35, gravity: -0.6, spread: 1 }, now);
    });
    view.piles?.forEach((p, i) => {
      const { obj, size } = this.piles[i];
      const was = (obj.userData.up as number | undefined) ?? 1;
      const up = (obj.userData.up = was + ((p.up ? 1 : 0) - was) * Math.min(1, dt / (p.up ? 220 : 60)));
      obj.visible = up > 0.05;
      const wob = p.shake * Math.sin(now / 24 + i);
      obj.scale.set(size * up * (1 + 0.05 * wob), size * 1.25 * up * (1 - 0.10 * wob), size * up * (1 - 0.05 * wob));
      obj.rotation.z = 0.05 * wob;
    });
    if (view.vents) this.vents?.update(view.vents, now, dt, kiwi, sparks, smoke);
    if (!this.lights.length) return;
    // The few real lights go where they matter most: the newest shots, then whatever glows nearest to the kiwi.
    const glowing = this.cracks.length
      ? this.cracks.filter((c) => c.heat > 0.1).map((c) => ({ at: c.mid, color: 0xff6a20, power: 95 * c.heat }))
      : this.lamps.map((l) => ({ at: l.at, color: 0x2fa8ff, power: 60 }));
    const spots = [...shots.slice(-2).map((s) => ({ ...s, power: 70 })), ...glowing.sort((a, b) => a.at.distanceTo(kiwi) - b.at.distanceTo(kiwi))];
    this.lights.forEach((l, i) => {
      const s = spots[i];
      if (!s) return void (l.intensity = 0);
      l.position.set(s.at.x, Math.max(1.6, s.at.y), s.at.z);
      l.color.set(s.color);
      l.intensity = s.power * Math.min(1, Math.max(0, (30 - s.at.distanceTo(kiwi)) / 8)); // eases in from the edge of the screen
    });
  }
}
