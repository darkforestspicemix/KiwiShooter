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
  motes: { color: number; size: number; count: number; fall: number; drift: number; glow: number };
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
          uniforms: { uTime: SHARED.uTime, uC: { value: new THREE.Color(0.75, 0.95, 0.85) }, uO: { value: mood.shafts * haze }, uP: { value: rng() * 6.28 } },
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
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uTime: SHARED.uTime, uO: this.origin, uC: { value: new THREE.Color(mood.motes.color).multiplyScalar(mood.motes.glow) }, uM: { value: new THREE.Vector3(mood.motes.size, mood.motes.fall, mood.motes.drift) }, uPx: { value: 900 } },
        vertexShader: `uniform float uTime, uPx; uniform vec3 uO, uM; varying float vA;
          void main() { vec3 box = vec3(64.0, 16.0, 52.0); vec3 p = position * box;
            float k = fract(position.x * 17.3 + position.z * 5.1);
            p.y -= uTime * uM.y * (0.6 + 0.8 * k);
            p.x += uTime * uM.z * 0.35 * (0.5 + k) + sin(uTime * (0.5 + k) + k * 40.0) * 0.8;
            p.z += cos(uTime * (0.4 + k) + k * 23.0) * 0.8;
            p = mod(p - uO, box) + uO - vec3(box.x * 0.5, 0.0, box.z * 0.5);
            p.y = mod(p.y, box.y);
            vA = smoothstep(0.0, 1.5, p.y) * smoothstep(16.0, 12.0, p.y) * (0.55 + 0.45 * sin(uTime * (1.0 + 2.0 * k) + k * 60.0));
            vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
            gl_PointSize = uM.x * (0.6 + 0.9 * k) * uPx * 1.45 / -mv.z; }`,
        fragmentShader: `uniform vec3 uC; varying float vA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d); gl_FragColor = vec4(uC * a * a * vA, 1.0); }`,
      }),
    );
    this.motes.frustumCulled = false;
    this.motes.renderOrder = 7;
    this.group.add(this.motes);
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
    this.group.traverse((o) => ((o as THREE.Mesh).material as THREE.Material | undefined)?.dispose());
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
  },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uTime, uExposure, uSat, uVig, uHurt; uniform vec3 uShadows, uLights;
    vec3 film(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    void main() {
      vec2 d = vUv - 0.5; float r2 = dot(d, d);
      vec2 ca = d * r2 * (0.006 + uHurt * 0.03);
      vec3 c = vec3(texture2D(tDiffuse, vUv + ca).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - ca).b);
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
