import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { Biome } from '../config/chapters';
import { SHARED } from './pbr';

/** The mood of each map: light, mist, particles and colour grade. */
export interface Mood {
  fog: number;
  fogDensity: number;
  sky: [string, string]; // ambient light from above, from below
  hemi: [number, number, number];
  sun: [number, number];
  /** Where the sun stands, relative to the action. */
  sunAt: [number, number, number];
  /** Strength of the warm light that follows the kiwi. */
  lantern: number;
  back: [number, number]; // cool light from behind, for silhouettes
  rim: [number, number, number];
  mist: [number, number]; // colour, opacity
  shafts: number;
  /** Colour of the light shafts; cool green unless said otherwise. */
  shaft?: [number, number, number];
  /** The air shimmers with heat. */
  haze?: number;
  /** It pours: drops in the air, rings on the ground, and lightning in the sky. */
  rain?: boolean;
  /** How far the kiwi sees by its own light (units); set only where it is dark. */
  dark?: number;
  motes: { color: number; size: number; count: number; fall: number; drift: number; glow: number; leaves?: boolean };
  grade: { exposure: number; saturation: number; shadows: [number, number, number]; lights: [number, number, number]; vignette: number };
  ground: { near: number; far: number; dapple: number };
}

export const MOOD: Record<Biome, Mood> = {
  bush: {
    fog: 0x0d2224, fogDensity: 0.0085, sky: ['#5f8f95', '#1a1f12'], hemi: [0x9cc8c8, 0x2b2c18, 0.55], sun: [0xffd296, 4.4], sunAt: [-24, 32, 3], lantern: 85, back: [0x63d6dc, 0.9], rim: [0.15, 0.38, 0.40],
    mist: [0x9fd0cf, 0.17], shafts: 0.16, motes: { color: 0xffb45e, size: 0.13, count: 150, fall: -0.25, drift: 0.7, glow: 2.2 },
    grade: { exposure: 1.12, saturation: 1.04, shadows: [0.90, 1.01, 1.05], lights: [1.06, 1.0, 0.92], vignette: 0.62 }, ground: { near: 0xa9b7a6, far: 0x39463f, dapple: 1 },
  },
  winter: {
    fog: 0x8ea9bd, fogDensity: 0.0075, sky: ['#a9c6de', '#6d7f92'], hemi: [0xc4dcf2, 0x7388a0, 0.62], sun: [0xffdcb4, 3.1], sunAt: [-28, 24, -4], lantern: 14, back: [0x9ccfff, 0.6], rim: [0.42, 0.58, 0.78],
    mist: [0xe6f1fb, 0.20], shafts: 0, motes: { color: 0xffffff, size: 0.13, count: 420, fall: 2.6, drift: 1.6, glow: 0.95 },
    grade: { exposure: 0.80, saturation: 0.98, shadows: [0.88, 0.98, 1.10], lights: [1.05, 1.0, 0.95], vignette: 0.66 }, ground: { near: 0xf2f6ff, far: 0xaebfd2, dapple: 0.26 },
  },
  coast: {
    fog: 0x7a96a0, fogDensity: 0.0055, sky: ['#9fc4d6', '#6b5a40'], hemi: [0xbfdcea, 0x8a7350, 0.5], sun: [0xffc888, 4.0], sunAt: [-28, 25, 0], lantern: 36, back: [0x86d2e6, 0.55], rim: [0.36, 0.50, 0.56],
    mist: [0xe4eef0, 0.10], shafts: 0, motes: { color: 0xfff0d6, size: 0.07, count: 150, fall: 0.1, drift: 2.8, glow: 0.8 },
    grade: { exposure: 0.80, saturation: 1.12, shadows: [0.84, 1.0, 1.10], lights: [1.08, 1.0, 0.88], vignette: 0.68 }, ground: { near: 0xffffff, far: 0xb9b0a0, dapple: 0.38 },
  },
  autumn: {
    fog: 0x5c3f22, fogDensity: 0.0085, sky: ['#b9b3a4', '#2f2416'], hemi: [0xc8cfd0, 0x46331c, 0.55], sun: [0xffb866, 4.7], sunAt: [-27, 23, 5], lantern: 45, back: [0xffa860, 0.7], rim: [0.46, 0.30, 0.13],
    mist: [0xf6d3a0, 0.13], shafts: 0.17, shaft: [1.0, 0.78, 0.42], motes: { color: 0xffffff, size: 0.30, count: 170, fall: 1.3, drift: 2.0, glow: 1, leaves: true },
    grade: { exposure: 0.95, saturation: 1.05, shadows: [0.98, 0.96, 0.98], lights: [1.08, 1.0, 0.88], vignette: 0.62 }, ground: { near: 0x737c7a, far: 0x48443a, dapple: 0.75 },
  },
  caves: {
    fog: 0x02060d, fogDensity: 0.013, sky: ['#16324e', '#05080e'], hemi: [0x3a68a8, 0x0a1220, 0.42], sun: [0x7fa8ff, 0.42], sunAt: [-12, 34, 8], lantern: 210, back: [0x2f8cff, 0.35], rim: [0.10, 0.42, 0.70],
    mist: [0x2a5a88, 0.10], shafts: 0, dark: 21, motes: { color: 0x3fb8ff, size: 0.13, count: 190, fall: -0.12, drift: 0.4, glow: 2.4 },
    grade: { exposure: 1.18, saturation: 1.08, shadows: [0.86, 0.98, 1.14], lights: [1.0, 1.0, 1.0], vignette: 0.72 }, ground: { near: 0xc4cfdc, far: 0x5f6f86, dapple: 0.2 },
  },
  volcano: {
    fog: 0x2c130d, fogDensity: 0.0095, sky: ['#6a6670', '#2a120a'], hemi: [0x98a0b2, 0x5a2410, 0.6], sun: [0xffd2b0, 3.6], sunAt: [-24, 27, 2], lantern: 60, back: [0xff5a1c, 1.2], rim: [0.62, 0.24, 0.08],
    mist: [0x7a564a, 0.16], shafts: 0, haze: 1, motes: { color: 0xff6418, size: 0.12, count: 330, fall: -1.7, drift: 1.6, glow: 3 },
    grade: { exposure: 1.10, saturation: 1.05, shadows: [0.98, 0.97, 1.02], lights: [1.05, 1.0, 0.92], vignette: 0.66 }, ground: { near: 0x9aa6b4, far: 0x545c68, dapple: 0.25 },
  },
  geysers: {
    fog: 0x8f9ea0, fogDensity: 0.0070, sky: ['#a4c0cc', '#7a6248'], hemi: [0xb4d2dc, 0x84705a, 0.55], sun: [0xffd8a4, 3.7], sunAt: [-27, 25, 2], lantern: 26, back: [0x8fdce6, 0.6], rim: [0.36, 0.50, 0.54],
    mist: [0xf2f6f4, 0.24], shafts: 0, motes: { color: 0xffffff, size: 0.10, count: 160, fall: -1.1, drift: 1.4, glow: 0.7 },
    grade: { exposure: 0.84, saturation: 1.14, shadows: [0.88, 0.99, 1.08], lights: [1.07, 1.0, 0.90], vignette: 0.66 }, ground: { near: 0xe8e0d4, far: 0x8f8a80, dapple: 0.22 },
  },
  fiord: {
    fog: 0x24363e, fogDensity: 0.0085, sky: ['#6f8c9c', '#161e1a'], hemi: [0xa4c4d6, 0x34402e, 1.05], sun: [0xb9d2ea, 2.7], sunAt: [-20, 32, 8], lantern: 80, back: [0x8cc2ff, 1.1], rim: [0.22, 0.36, 0.48],
    mist: [0xa9c2cc, 0.22], shafts: 0, rain: true, motes: { color: 0xcfe4f2, size: 0.09, count: 90, fall: 3, drift: 4, glow: 0.6 },
    grade: { exposure: 1.14, saturation: 1.08, shadows: [0.88, 0.99, 1.10], lights: [1.03, 1.0, 0.95], vignette: 0.68 }, ground: { near: 0xb4bcb8, far: 0x46524f, dapple: 0.2 },
  },  swamp: {
    fog: 0x2a3a24, fogDensity: 0.0095, sky: ['#8ba070', '#171c0e'], hemi: [0xb8c898, 0x2c3016, 0.62], sun: [0xffdf9c, 3.7], sunAt: [-23, 29, 4], lantern: 75, back: [0xa8e078, 0.9], rim: [0.26, 0.38, 0.16],
    mist: [0xc8dca4, 0.24], shafts: 0.13, shaft: [0.88, 0.95, 0.55], motes: { color: 0xc4ff50, size: 0.15, count: 170, fall: -0.15, drift: 0.7, glow: 2.4 },
    grade: { exposure: 1.06, saturation: 1.05, shadows: [0.93, 1.02, 0.97], lights: [1.06, 1.02, 0.88], vignette: 0.64 }, ground: { near: 0xb8c0a4, far: 0x4c543a, dapple: 0.85 },
  },
  desert: {
    fog: 0xd0a068, fogDensity: 0.0058, sky: ['#9cc0dc', '#a0703c'], hemi: [0xc4d8ea, 0xa87444, 0.52], sun: [0xffcf90, 4.4], sunAt: [-27, 25, 2], lantern: 8, back: [0xffb478, 0.5], rim: [0.54, 0.38, 0.20],
    mist: [0xf0cc98, 0.09], shafts: 0, haze: 1, motes: { color: 0xffe2b0, size: 0.07, count: 190, fall: 0.05, drift: 3, glow: 0.8 },
    grade: { exposure: 0.70, saturation: 1.16, shadows: [0.90, 0.97, 1.09], lights: [1.07, 1.0, 0.89], vignette: 0.68 }, ground: { near: 0xf6dcb8, far: 0xb88a60, dapple: 0.3 },
  },

};

/** A soft gradient sky with a warm sun and a cool window, as reflections and ambient light (never drawn itself). */
export function environment(renderer: THREE.WebGLRenderer, mood: Mood): THREE.Texture {
  const scene = new THREE.Scene();
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 128;
  const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, mood.sky[0]);
  g.addColorStop(0.5, mood.sky[0]);
  g.addColorStop(0.56, mood.sky[1]);
  g.addColorStop(1, mood.sky[1]);
  x.fillStyle = g;
  x.fillRect(0, 0, 4, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide })));
  const lamp = (color: number, k: number, at: [number, number, number], r: number) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) }));
    m.position.set(...at);
    scene.add(m);
  };
  lamp(mood.sun[0], 9, mood.sunAt, 6);
  lamp(mood.back[0], 4, [24, 16, -28], 8);
  const pm = new THREE.PMREMGenerator(renderer);
  const out = pm.fromScene(scene, 0.03).texture;
  pm.dispose();
  return out;
}

let puff: THREE.Texture | null = null;

/** A soft, uneven cloud: mist, smoke. */
export function cloudTexture(): THREE.Texture {
  if (puff) return puff;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 90; i++) {
    const a = rnd() * 6.28;
    const d = Math.sqrt(rnd()) * 74;
    const r = 18 + rnd() * 38;
    const px = 128 + Math.cos(a) * d;
    const py = 128 + Math.sin(a) * d;
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(255,255,255,${0.05 + rnd() * 0.08})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(px - r, py - r, r * 2, r * 2);
  }
  puff = new THREE.CanvasTexture(c);
  return puff;
}

/** Drifting ground mist, light shafts and floating particles that travel with the camera. */
export class Air {
  readonly group = new THREE.Group();
  private mist: THREE.Mesh[] = [];
  private shafts: THREE.Mesh[] = [];
  private motes: THREE.Points;
  private origin = { value: new THREE.Vector3() };

  /** `haze` thins the mist and the light shafts, for a camera that looks along them. */
  constructor(mood: Mood, size: { w: number; h: number }, rng: () => number, haze = 1) {
    const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: cloudTexture(), color: mood.mist[0], transparent: true, opacity: 0, depthWrite: false, fog: false }));
      m.userData = { x: rng() * 60, z: rng() * 46, s: 16 + rng() * 16, v: 0.25 + rng() * 0.5, p: rng() * 6.28, o: mood.mist[1] * haze * (0.5 + rng() * 0.7) };
      m.position.y = 0.9 + rng() * 1.5;
      m.rotation.y = rng() * 6.28;
      m.renderOrder = 5;
      this.mist.push(m);
      this.group.add(m);
    }
    if (mood.shafts) {
      const geo = new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0);
      const mat = () =>
        new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
          uniforms: { uTime: SHARED.uTime, uC: { value: new THREE.Color(...(mood.shaft ?? [0.75, 0.95, 0.85])) }, uO: { value: mood.shafts * haze }, uP: { value: rng() * 6.28 } },
          vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: `varying vec2 vUv; uniform vec3 uC; uniform float uO, uP, uTime;
            void main() { float x = vUv.x * 2.0 - 1.0; float a = (1.0 - x * x); a *= a;
              a *= 0.65 + 0.35 * sin(vUv.x * 21.0 + uP + uTime * 0.15) * sin(vUv.x * 9.0 - uTime * 0.1);
              a *= smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
              gl_FragColor = vec4(uC * a * uO * (0.75 + 0.25 * sin(uTime * 0.4 + uP)), 1.0); }`,
        });
      for (let i = 0; i < 14; i++) {
        const s = new THREE.Mesh(geo, mat());
        s.position.set(rng() * size.w, 0, rng() * size.h);
        s.scale.set(3 + rng() * 4, 24, 1);
        s.rotation.set(-0.35, 0, 0.55);
        s.renderOrder = 6;
        this.shafts.push(s);
        this.group.add(s);
      }
    }
    const n = mood.motes.count;
    const pos = new Float32Array(n * 3).map(() => rng());
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.motes = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: mood.motes.leaves ? THREE.NormalBlending : THREE.AdditiveBlending,
        uniforms: { uTime: SHARED.uTime, uO: this.origin, uC: { value: new THREE.Color(mood.motes.color).multiplyScalar(mood.motes.glow) }, uM: { value: new THREE.Vector3(mood.motes.size, mood.motes.fall, mood.motes.drift) }, uPx: { value: 900 } },
        vertexShader: `uniform float uTime, uPx; uniform vec3 uO, uM; varying float vA; varying float vK;
          void main() { vec3 box = vec3(64.0, 16.0, 52.0); vec3 p = position * box;
            float k = fract(position.x * 17.3 + position.z * 5.1); vK = k;
            p.y -= uTime * uM.y * (0.6 + 0.8 * k);
            p.x += uTime * uM.z * 0.35 * (0.5 + k) + sin(uTime * (0.5 + k) + k * 40.0) * 0.8;
            p.z += cos(uTime * (0.4 + k) + k * 23.0) * 0.8;
            p = mod(p - uO, box) + uO - vec3(box.x * 0.5, 0.0, box.z * 0.5);
            p.y = mod(p.y, box.y);
            vA = smoothstep(0.0, 1.5, p.y) * smoothstep(16.0, 12.0, p.y) * (0.55 + 0.45 * sin(uTime * (1.0 + 2.0 * k) + k * 60.0));
            vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
            gl_PointSize = uM.x * (0.6 + 0.9 * k) * uPx * 1.45 / -mv.z; }`,
        fragmentShader: mood.motes.leaves
          ? /* glsl */ `uniform float uTime; varying float vA; varying float vK;
          void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float a = uTime * (0.7 + vK * 1.6) + vK * 50.0; p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
            float turn = 0.25 + 0.75 * abs(sin(uTime * (1.3 + vK * 2.0) + vK * 33.0)); // seen edge-on as it tumbles
            float w = 0.42 * turn * (1.0 - p.x * p.x) * (1.0 + 0.25 * sin(p.x * 14.0)); if (abs(p.y) > w || abs(p.x) > 0.95) discard;
            vec3 c = vK < 0.33 ? vec3(0.95, 0.42, 0.06) : vK < 0.66 ? vec3(0.98, 0.66, 0.12) : vec3(0.70, 0.20, 0.05);
            gl_FragColor = vec4(c * (0.55 + 0.6 * turn) * (abs(p.y) < 0.035 ? 0.7 : 1.0), min(1.0, vA * 1.8)); }`
          : `uniform vec3 uC; varying float vA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d); gl_FragColor = vec4(uC * a * a * vA, 1.0); }`,
      }),
    );
    this.motes.frustumCulled = false;
    this.motes.renderOrder = 7;
    this.group.add(this.motes);
    if (mood.rain) this.rain(rng);
  }

  /** Streaks through the air and rings where they land, in a box that travels with the camera. */
  private rain(rng: () => number): void {
    const wrapped = `vec2 box = vec2(64.0, 50.0); p.xz = mod(p.xz - uO.xz, box) + uO.xz - box * 0.5;`;
    const drops = 1100;
    const pos = new Float32Array(drops * 6);
    const end = new Float32Array(drops * 2);
    for (let i = 0; i < drops; i++) {
      const at = [rng(), rng(), rng()];
      pos.set([...at, ...at], i * 6);
      end[i * 2 + 1] = 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    const streaks = new THREE.LineSegments(
      g,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { uTime: SHARED.uTime, uO: this.origin },
        vertexShader: `attribute float aEnd; uniform float uTime; uniform vec3 uO; varying float vA;
          void main() { float k = fract(position.x * 17.3 + position.z * 5.1); vec3 p = position * vec3(64.0, 18.0, 50.0);
            p.y = 18.0 - mod(p.y + uTime * (21.0 + 9.0 * k), 18.0); p.x += (18.0 - p.y) * -0.16; ${wrapped}
            p += vec3(0.16, 1.0, 0.0) * aEnd * (1.0 + 0.6 * k);
            vA = (0.16 + 0.26 * k) * (1.0 - aEnd); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
        fragmentShader: 'varying float vA; void main() { gl_FragColor = vec4(0.72, 0.84, 0.95, vA); }',
      }),
    );
    const n = 420;
    const h = new THREE.BufferGeometry();
    h.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).map(() => rng()), 3));
    const rings = new THREE.Points(
      h,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { uTime: SHARED.uTime, uO: this.origin, uPx: (this.motes.material as THREE.ShaderMaterial).uniforms.uPx },
        vertexShader: `uniform float uTime, uPx; uniform vec3 uO; varying float vT;
          float h1(float n) { return fract(sin(n) * 43758.5453); }
          void main() { float t = uTime * 2.4 + position.y * 9.0; vT = fract(t); float c = floor(t) + position.x * 91.0;
            vec3 p = vec3(h1(c) * 64.0, 0.07, h1(c + 7.7) * 50.0); ${wrapped}
            vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = 0.62 * uPx * 1.45 / -mv.z; }`,
        fragmentShader: `varying float vT; void main() { vec2 q = (gl_PointCoord * 2.0 - 1.0) * vec2(1.0, 1.35); float d = length(q) - vT * 0.8;
          float a = smoothstep(0.16, 0.0, abs(d)) * (1.0 - vT) * 0.5; if (a < 0.01) discard; gl_FragColor = vec4(0.80, 0.90, 0.96, a); }`,
      }),
    );
    for (const o of [streaks, rings]) {
      o.frustumCulled = false;
      o.renderOrder = 7;
      this.group.add(o);
    }
  }

  update(t: number, focus: THREE.Vector3, viewHeight: number): void {
    this.origin.value.copy(focus);
    (this.motes.material as THREE.ShaderMaterial).uniforms.uPx.value = viewHeight;
    const wrap = (v: number, n: number) => ((v % n) + n) % n;
    for (const m of this.mist) {
      const d = m.userData as { x: number; z: number; s: number; v: number; p: number; o: number };
      const x = wrap(d.x + t * d.v - focus.x, 60) - 30;
      const z = wrap(d.z + t * d.v * 0.3 - focus.z, 46) - 23;
      m.position.x = focus.x + x;
      m.position.z = focus.z + z;
      m.scale.set(d.s, 1, d.s * 0.7);
      // Fades at the wrap edges, and stays thin around the kiwi so the fight is easy to read.
      const clear = Math.min(1, Math.hypot(x, z * 1.3) / 15);
      const edge = Math.min(1, (30 - Math.abs(x)) / 8, (23 - Math.abs(z)) / 7);
      (m.material as THREE.MeshBasicMaterial).opacity = d.o * edge * (0.25 + 0.75 * clear * clear) * (0.8 + 0.2 * Math.sin(t * 0.3 + d.p));
    }
  }

  dispose(): void {
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      (m.material as THREE.Material | undefined)?.dispose();
      m.geometry?.dispose();
    });
  }
}

const GRADE = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uExposure: { value: 1 },
    uSat: { value: 1 },
    uShadows: { value: new THREE.Vector3(1, 1, 1) },
    uLights: { value: new THREE.Vector3(1, 1, 1) },
    uVig: { value: 0.5 },
    uHurt: { value: 0 },
    uHaze: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uTime, uExposure, uSat, uVig, uHurt, uHaze; uniform vec3 uShadows, uLights;
    vec3 film(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    void main() {
      vec2 d = vUv - 0.5; float r2 = dot(d, d);
      vec2 ca = d * r2 * (0.006 + uHurt * 0.03);
      vec2 uv = vUv + uHaze * vec2(sin(vUv.y * 70.0 - uTime * 5.0) + sin(vUv.y * 31.0 - uTime * 3.1 + vUv.x * 9.0), 0.0) * 0.00055;
      vec3 c = vec3(texture2D(tDiffuse, uv + ca).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - ca).b);
      c = film(c * uExposure);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSat);
      c *= mix(uShadows, uLights, smoothstep(0.0, 0.8, l));
      c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
      c *= 1.0 - uVig * pow(r2 * 2.0, 1.25);
      c = mix(c, c * vec3(1.15, 0.55, 0.5), uHurt * smoothstep(0.05, 0.5, r2));
      float n = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
      gl_FragColor = vec4(c + (n - 0.5) * 0.018, 1.0);
    }`,
};

/** Bloom, film curve, colour grade, vignette and grain. Used in High quality; Low draws straight to the screen. */
export class Lens {
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private grade: ShaderPass;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    this.composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.65, 1.0);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(GRADE);
    this.composer.addPass(this.grade);
  }

  setMood(m: Mood): void {
    const u = this.grade.uniforms;
    u.uExposure.value = m.grade.exposure;
    u.uSat.value = m.grade.saturation;
    (u.uShadows.value as THREE.Vector3).set(...m.grade.shadows);
    (u.uLights.value as THREE.Vector3).set(...m.grade.lights);
    u.uVig.value = m.grade.vignette;
    u.uHaze.value = m.haze ?? 0;
  }

  setSize(w: number, h: number, ratio: number): void {
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(w, h);
  }

  render(time: number, hurt: number): void {
    this.grade.uniforms.uTime.value = time;
    this.grade.uniforms.uHurt.value = hurt;
    this.composer.render();
  }
}
