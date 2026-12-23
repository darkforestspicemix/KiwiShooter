import * as THREE from 'three';
import type { MapDescription, RingWaveView } from '../view/types';
import { model } from './assets';
import { cloudTexture } from './atmosphere';
import { PX_PER_UNIT } from './coords';
import { glow } from './glow';
import { geo } from './materials';
import type { Particles } from './particles';
import { SHARED } from './pbr';
import { dress } from './sculpted';

/** Everything wet: hot pools, mud, puddles, geysers, steam, waterfalls, the Wallaby's rings of water, and lightning. */

const u = (px: number) => px / PX_PER_UNIT;

const NOISE = /* glsl */ `
  float wh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  vec2 wh2(vec2 p) { return vec2(wh(p), wh(p + 17.7)); }
  float wn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), f.x), f.y); }`;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export type PoolKind = MapDescription['pools'][number]['kind'];

/** What the surface looks like at `vP`; `r` is 1 at the shore. Writes colour, slope of the surface and opacity. */
const SURFACE: Record<PoolKind, string> = {
  // Bands of colour, each from what lives at that heat: rust at the rim, then sulphur, green, turquoise and the deep.
  hot: `
    float rim = r + (wn(vP * 1.1) - 0.5) * 0.16 + (wn(vP * 4.0) - 0.5) * 0.06;
    c = vec3(0.42, 0.13, 0.03);
    c = mix(c, vec3(0.56, 0.22, 0.03), smoothstep(1.14, 1.05, rim));
    c = mix(c, vec3(0.60, 0.42, 0.06), smoothstep(1.02, 0.93, rim));
    c = mix(c, vec3(0.13, 0.50, 0.26), smoothstep(0.92, 0.83, rim));
    c = mix(c, vec3(0.02, 0.38, 0.44), smoothstep(0.83, 0.66, rim));
    c = mix(c, vec3(0.01, 0.16, 0.33), smoothstep(0.62, 0.12, rim));
    wet = smoothstep(1.0, 0.94, rim);
    slope = (vec2(wn(vP * 1.6 + uTime * 0.5), wn(vP * 1.6 - uTime * 0.45 + 9.0)) - 0.5) * 0.35;
    a = smoothstep(1.26, 1.04, rim);`,
  // Thick bubbles that swell, burst and leave a ring.
  mud: `
    float rim = r + (wn(vP * 0.9) - 0.5) * 0.22 + (wn(vP * 3.4) - 0.5) * 0.07;
    float swirl = wn(vP * 1.3 + vec2(wn(vP * 0.8 + uTime * 0.05), wn(vP * 0.8 - uTime * 0.05)) * 2.0);
    c = mix(vec3(0.16, 0.095, 0.062), vec3(0.30, 0.20, 0.145), swirl);
    slope = (vec2(wn(vP * 2.0), wn(vP * 2.0 + 5.0)) - 0.5) * 0.30;
    for (int k = 0; k < 2; k++) {
      vec2 q = vP * (k == 0 ? 0.62 : 1.05) + float(k) * 7.3; vec2 id = floor(q);
      float t = uTime * (0.28 + 0.2 * wh(id + 3.0)) + wh(id) * 9.0; float age = fract(t);
      vec2 d = fract(q) - 0.5 - (wh2(id + floor(t)) - 0.5) * 0.45; float l = length(d);
      float R = 0.26 * smoothstep(0.0, 0.62, age);
      if (age < 0.62) { if (l < R) { slope += d / max(R, 0.01) * 1.25; c *= 1.12; } }
      else { float g = (age - 0.62) / 0.38; float w = l - (0.2 + 0.2 * g); slope += normalize(d + 1e-4) * exp(-w * w * 900.0) * (1.0 - g) * 1.2; c *= 1.0 - 0.45 * (1.0 - g) * smoothstep(0.16, 0.0, l); }
    }
    c = mix(c, vec3(0.30, 0.22, 0.17), smoothstep(0.93, 1.04, rim));
    wet = 0.8 * smoothstep(1.06, 0.95, rim);
    a = smoothstep(1.20, 1.0, rim);`,
  // Still, dark water, pitted by the rain.
  puddle: `
    float rim = r + (wn(vP * 0.7) - 0.5) * 0.24 + (wn(vP * 2.6) - 0.5) * 0.08;
    c = mix(vec3(0.030, 0.060, 0.070), vec3(0.012, 0.030, 0.042), smoothstep(1.0, 0.5, rim));
    slope = (vec2(wn(vP * 1.2 + uTime * 0.6), wn(vP * 1.2 - uTime * 0.5 + 4.0)) - 0.5) * 0.10;
    for (int k = 0; k < 3; k++) {
      vec2 q = vP * 1.15 + float(k) * 3.7; vec2 id = floor(q);
      float t = uTime * 1.5 + wh(id + float(k)) * 7.0; float age = fract(t);
      vec2 d = fract(q) - 0.5 - (wh2(id + floor(t)) - 0.5) * 0.5; float w = length(d) - age * 0.42;
      slope += normalize(d + 1e-4) * exp(-w * w * 1500.0) * (1.0 - age) * 0.8;
    }
    wet = smoothstep(1.02, 0.96, rim);
    glint = 0.45 + 0.9 * smoothstep(0.25, 0.75, wn(vP * vec2(0.28, 0.5) + slope * 0.6 + uTime * 0.04)); // clouds, mirrored
    c = mix(vec3(0.020, 0.022, 0.018), c, wet);
    a = smoothstep(1.16, 1.0, rim) * mix(0.55, 0.92, wet);`,
  // Black water under rafts of duckweed, with gas coming up between them.
  bog: `
    float rim = r + (wn(vP * 0.6) - 0.5) * 0.24 + (wn(vP * 2.4) - 0.5) * 0.08;
    vec2 q = vP + vec2(wn(vP * 0.5 + uTime * 0.03), wn(vP * 0.5 - uTime * 0.03 + 5.0)) * 0.7;
    float weed = smoothstep(0.50, 0.60, wn(q * 0.75) * 0.68 + wn(q * 2.6) * 0.22 + smoothstep(0.55, 1.0, rim) * 0.22);
    c = mix(vec3(0.030, 0.038, 0.014), vec3(0.010, 0.016, 0.008), smoothstep(0.95, 0.4, rim));
    slope = (vec2(wn(vP * 1.1 + uTime * 0.35), wn(vP * 1.1 - uTime * 0.3 + 4.0)) - 0.5) * 0.12;
    { vec2 b = vP * 0.55 + 2.3; vec2 id = floor(b); float t = uTime * (0.22 + 0.2 * wh(id)) + wh(id + 5.0) * 9.0; float age = fract(t);
      vec2 d = fract(b) - 0.5 - (wh2(id + floor(t)) - 0.5) * 0.4; float w = length(d) - age * 0.46; float k = exp(-w * w * 900.0) * (1.0 - age);
      slope += normalize(d + 1e-4) * k * 0.9; weed *= 1.0 - smoothstep(0.24, 0.02, length(d)) * (1.0 - age); }
    float leaf = wn(q * 15.0);
    vec3 green = mix(vec3(0.075, 0.115, 0.014), vec3(0.20, 0.27, 0.045), leaf) * (0.75 + 0.5 * wn(q * 1.7 + 8.0));
    c = mix(c, green, weed);
    slope += (vec2(leaf, wn(q * 15.0 + 3.0)) - 0.5) * 0.5 * weed;
    c = mix(vec3(0.030, 0.026, 0.012), c, smoothstep(1.05, 0.95, rim));
    wet = smoothstep(1.04, 0.96, rim) * (1.0 - 0.93 * weed);
    glint = 0.5 + 0.8 * smoothstep(0.3, 0.75, wn(vP * vec2(0.3, 0.5) + uTime * 0.03));
    a = smoothstep(1.18, 1.0, rim);`,
  // A slow whirl of sand, sliding down to the middle.
  quicksand: `
    float rim = r + (wn(vP * 0.8) - 0.5) * 0.10;
    vec2 dir = vQ / max(r, 0.02); float turn = atan(vQ.y, vQ.x);
    float sp = sin(turn * 3.0 + log(max(r, 0.05)) * 7.0 + uTime * 1.5 + (wn(vP * 0.9) - 0.5) * 1.6);
    float flow = wn(vec2(turn * 5.0 + log(max(r, 0.05)) * 9.0 + uTime * 1.1, r * 11.0 + uTime * 1.6));
    float grain = wn(vP * 26.0);
    c = mix(vec3(0.17, 0.085, 0.032), vec3(0.50, 0.295, 0.130), smoothstep(0.05, 0.95, r));
    c *= 0.90 + 0.13 * sp + 0.16 * (flow - 0.5) + 0.14 * (grain - 0.5);
    c *= smoothstep(-0.05, 0.22, r) * 0.65 + 0.35;
    slope = dir * -0.42 * smoothstep(1.06, 0.8, rim) + dir * 0.35 * smoothstep(0.84, 1.0, rim) * smoothstep(1.18, 1.02, rim) + vec2(-dir.y, dir.x) * 0.16 * sp;
    wet = 0.0;
    a = smoothstep(1.16, 0.96, rim);`,
};

/** A round pool on the ground. */
export function pool(kind: PoolKind, r: number, look: { sky: number; sun: THREE.Vector3 }): THREE.Mesh {
  const m = new THREE.Mesh(
    geo('wetPool', () => new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2)),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: SHARED.uTime, uSky: { value: new THREE.Color(look.sky) }, uSun: { value: look.sun.clone().normalize() } },
      vertexShader: 'varying vec2 vQ; varying vec2 vP; varying vec3 vW; void main() { vQ = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec2 vQ; varying vec2 vP; varying vec3 vW; uniform float uTime; uniform vec3 uSky, uSun; ${NOISE}
        void main() {
          float r = length(vQ); vec3 c; vec2 slope; float wet; float a; float glint = 1.0;
          ${SURFACE[kind]}
          if (a < 0.01) discard;
          vec3 N = normalize(vec3(slope.x, 1.0, slope.y)); vec3 V = normalize(cameraPosition - vW);
          c *= 0.72 + 0.42 * max(dot(N, uSun), 0.0);
          float fr = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
          c = mix(c, uSky, clamp(fr * ${kind === 'puddle' || kind === 'bog' ? '1.7' : '1.5'} * glint, 0.0, 0.75) * wet);
          c += vec3(1.0, 0.95, 0.85) * pow(max(dot(N, normalize(uSun + V)), 0.0), ${kind === 'mud' ? '60.0) * 0.35' : '300.0) * 1.6'} * wet;
          gl_FragColor = vec4(c, a); ${OUT} }`,
    }),
  );
  m.scale.set(r, 1, r);
  m.position.y = 0.045;
  m.renderOrder = 1;
  return m;
}

export interface Plume {
  x: number;
  y?: number;
  z: number;
  w: number;
  h: number;
}

/** Steam (or spray) rising in slow curls: all of a map's in one draw. */
export function plumes(at: Plume[], color: number, opacity: number, speed = 1): THREE.InstancedMesh {
  const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const m = new THREE.InstancedMesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uTime: SHARED.uTime, uC: { value: new THREE.Color(color) }, uO: { value: opacity }, uV: { value: speed }, uMap: { value: cloudTexture() } },
      vertexShader: 'varying vec2 vUv; varying float vK; void main() { vUv = uv; vK = fract(instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.73); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; varying float vK; uniform float uTime, uO, uV; uniform vec3 uC; uniform sampler2D uMap; ${NOISE}
        void main() { float t = uTime * uV + vK * 40.0; float x = vUv.x * 2.0 - 1.0; float y = vUv.y;
          x += (wn(vec2(y * 2.2 - t * 0.35, vK * 9.0)) - 0.5) * 1.1 * y;
          float n = wn(vec2(x * 1.7 + vK * 5.0, y * 2.6 - t * 0.55)) * 0.65 + wn(vec2(x * 4.0, y * 6.0 - t * 0.95)) * 0.35;
          float w = 0.22 + 0.55 * y; float a = smoothstep(w, w * 0.15, abs(x)) * smoothstep(0.22, 0.75, n);
          a *= smoothstep(0.0, 0.10, y) * smoothstep(1.0, 0.35, y) * smoothstep(1.0, 0.8, abs(vUv.x * 2.0 - 1.0));
          gl_FragColor = vec4(uC, a * uO); ${OUT} }`,
    }),
    at.length,
  );
  const mat = new THREE.Matrix4();
  const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.45, 0, 0)); // back toward the camera's view
  at.forEach((p, i) => m.setMatrixAt(i, mat.compose(new THREE.Vector3(p.x, p.y ?? 0.1, p.z), lean, new THREE.Vector3(p.w, p.h, 1))));
  m.frustumCulled = false;
  m.renderOrder = 5;
  return m;
}

/** Water coming down a rock face: w wide, h high, facing the camera. */
export function waterfall(w: number, h: number): THREE.Mesh {
  const m = new THREE.Mesh(
    geo('waterfall', () => {
      // Bows outward as it leaves the edge.
      const g = new THREE.PlaneGeometry(1, 1, 1, 10).translate(0, 0.5, 0);
      const p = g.getAttribute('position');
      for (let i = 0; i < p.count; i++) p.setZ(i, 1.6 * (1 - p.getY(i) ** 2.5));
      return g;
    }),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uTime: SHARED.uTime, uS: { value: new THREE.Vector2(w, h) } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform float uTime; uniform vec2 uS; ${NOISE}
        void main() { vec2 p = vUv * uS; float drop = pow(1.0 - vUv.y, 0.7) * uS.y;
          float s = wn(vec2(p.x * 3.2, p.y * 0.35 + uTime * 5.5)) * 0.55 + wn(vec2(p.x * 8.0, p.y * 0.8 + uTime * 8.0)) * 0.45;
          float x = abs(vUv.x * 2.0 - 1.0) + (wn(vec2(p.y * 0.8 + uTime * 3.0, 2.0)) - 0.5) * 0.35;
          float a = smoothstep(1.0, 0.55, x) * (0.45 + 0.55 * smoothstep(0.25, 0.7, s)) * smoothstep(1.0, 0.97, vUv.y);
          vec3 c = mix(vec3(0.20, 0.32, 0.38), vec3(0.78, 0.88, 0.94), smoothstep(0.3, 0.75, s) * (0.55 + 0.45 * drop / uS.y));
          gl_FragColor = vec4(c, a * 0.95); ${OUT} }`,
    }),
  );
  m.scale.set(w, h, 1);
  m.renderOrder = 2;
  return m;
}

const JET_H = 9.5;

/** The water column of a geyser; `uH` 0..1 is how far up it stands. */
export function jet(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const m = new THREE.Mesh(
    geo('jet', () => new THREE.CylinderGeometry(1, 0.55, 1, 20, 12, true).translate(0, 0.5, 0)),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uTime: SHARED.uTime, uH: { value: 0 } },
      vertexShader: `varying vec2 vUv; varying float vF; uniform float uTime, uH; ${NOISE}
        void main() { vUv = uv; vec3 p = position; float y = p.y;
          float wide = mix(0.75, 2.1, y * y) + (wn(vec2(y * 5.0 - uTime * 9.0, uv.x * 6.0)) - 0.5) * 0.5 * y;
          p.xz *= wide; p.y = y * ${JET_H.toFixed(1)} * uH * (0.92 + 0.12 * wn(vec2(uTime * 7.0, uv.x * 5.0)));
          vec3 n = normalize(normalMatrix * vec3(normal.x, 0.15, normal.z)); vF = abs(n.z);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying vec2 vUv; varying float vF; uniform float uTime, uH; ${NOISE}
        void main() { float s = wn(vec2(vUv.x * 26.0, vUv.y * 3.0 - uTime * 4.5)) * 0.6 + wn(vec2(vUv.x * 60.0, vUv.y * 9.0 - uTime * 9.0)) * 0.4;
          float a = smoothstep(0.15 + 0.55 * vUv.y * vUv.y, 0.75, s + 0.25) * smoothstep(1.0, 0.72, vUv.y) * smoothstep(0.05, 0.5, vF);
          vec3 c = mix(vec3(0.24, 0.52, 0.60), vec3(0.95, 1.0, 1.02), smoothstep(0.3, 0.75, s));
          gl_FragColor = vec4(c, a * 0.85 * smoothstep(0.02, 0.2, uH)); ${OUT} }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 6;
  return m;
}

/** The geysers: their stone mouths, and the water when it comes. */
export class Vents {
  readonly group = new THREE.Group();
  private list: { at: THREE.Vector3; jet: ReturnType<typeof jet>; heat: number; blown: boolean }[];

  constructor(vents: MapDescription['vents']) {
    this.list = vents.map((v, i) => {
      const at = new THREE.Vector3(u(v.x), 0, u(v.y));
      const src = model('vent');
      if (src) {
        const m = src.clone(true);
        dress(m, 0.3);
        m.position.copy(at);
        m.scale.setScalar(1.25);
        m.rotation.y = i * 2.4;
        this.group.add(m);
      }
      const j = jet();
      j.position.copy(at).setY(0.2);
      j.visible = false;
      this.group.add(j);
      return { at: at.clone().setY(0.45), jet: j, heat: 0, blown: false };
    });
  }

  update(heat: readonly number[], now: number, dt: number, kiwi: THREE.Vector3, sparks: Particles, smoke: Particles): void {
    this.list.forEach((v, i) => {
      const h = heat[i] ?? 0;
      v.heat += (h - v.heat) * Math.min(1, dt / (h > v.heat ? 60 : 130));
      const up = Math.max(0, (v.heat - 0.5) / 0.5);
      v.jet.visible = up > 0.03;
      v.jet.material.uniforms.uH.value = up;
      if (h < 0.4) v.blown = false;
      if (h < 0.01 || v.at.distanceTo(kiwi) > 32) return;
      const chance = (perSecond: number) => Math.random() < (dt / 1000) * perSecond;
      if (h <= 0.55) {
        // Coming to the boil.
        if (chance(34 * h)) smoke.burst({ n: 1, at: v.at, color: 0xf4fbff, speed: 1.2, up: 2.5 + 6 * h, size: 0.32, life: 520, alpha: 0.95, gravity: 14, spread: 0.5 }, now);
        if (chance(20 * h)) smoke.burst({ n: 1, at: v.at, color: 0xffffff, speed: 0.5, up: 2.2, size: 1.3, grow: 1.6, life: 1200, alpha: 0.3, gravity: -0.6, spread: 0.4 }, now);
        return;
      }
      if (!v.blown) {
        v.blown = true;
        smoke.burst({ n: 16, at: v.at, color: 0xf6fcff, speed: 6, up: 9, size: 0.45, life: 900, alpha: 0.95, gravity: 17, drag: 0.4, spread: 0.6 }, now);
        smoke.burst({ n: 8, at: v.at, color: 0xffffff, speed: 5, up: 1.5, size: 2.2, grow: 1.6, life: 1000, alpha: 0.4, gravity: -0.5, drag: 2.4, spread: 1 }, now);
        sparks.burst({ n: 10, at: v.at, color: 0xbfeeff, speed: 4, up: 12, size: 0.2, life: 900, gain: 1.6, gravity: 15 }, now);
      }
      if (chance(26 * up)) smoke.burst({ n: 1, at: v.at.clone().setY(JET_H * 0.8 * up), color: 0xf4fbff, speed: 3.4, up: 2, size: 0.4, life: 950, alpha: 0.9, gravity: 15, spread: 1 }, now);
      if (chance(9)) smoke.burst({ n: 1, at: v.at.clone().setY(JET_H * 0.7 * up), color: 0xffffff, speed: 1.4, up: 1, size: 2.6, grow: 1.5, life: 1300, alpha: 0.28, gravity: -0.3, spread: 1 }, now);
    });
  }
}

const RING_PROFILE: [number, number][] = [[-1.25, 0], [-0.7, 0.35], [-0.15, 0.85], [0.3, 1.06], [0.62, 0.92], [0.55, 0.55], [0.72, 0.2], [1.0, 0]];

/** A ring of water, seen as a wave with a crest. Unit-less: the shader sets its size and where its gaps are. */
export function ringWave(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const m = new THREE.Mesh(
    geo('ringWave', () => {
      const n = 160;
      const k = RING_PROFILE.length;
      const pos: number[] = [];
      const uv: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i <= n; i++)
        for (let j = 0; j < k; j++) {
          pos.push((i / n) * Math.PI * 2, RING_PROFILE[j][1], RING_PROFILE[j][0]);
          uv.push(i / n, j / (k - 1));
          if (i < n && j < k - 1) {
            const a = i * k + j;
            idx.push(a, a + k, a + 1, a + 1, a + k, a + k + 1);
          }
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      return g;
    }),
    new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide,
      uniforms: { uTime: SHARED.uTime, uR: { value: 1 }, uGap: { value: 0.3 }, uGaps: { value: new THREE.Vector3() }, uA: { value: 1 } },
      vertexShader: `varying vec2 vUv; varying float vM; varying float vS; uniform float uTime, uR, uGap, uA; uniform vec3 uGaps; ${NOISE}
        float open(float a, float g) { float d = abs(mod(a - g + 3.14159, 6.28318) - 3.14159); return smoothstep(uGap * 0.5, uGap * 0.5 + 0.12, d); }
        void main() { vUv = uv; float a = position.x;
          vM = open(a, uGaps.x) * open(a, uGaps.y) * open(a, uGaps.z);
          float s = a * uR; float h = (1.0 + 0.32 * (wn(vec2(s * 0.9, uTime * 3.0)) - 0.5)) * vM * uA;
          float r = uR + position.z * (0.45 + 0.55 * vM);
          vS = s; vec3 p = vec3(cos(a) * r, position.y * 1.35 * h + 0.05, sin(a) * r);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying vec2 vUv; varying float vM; varying float vS; uniform float uTime, uA; ${NOISE}
        void main() { if (vM < 0.04) discard;
          float n = wn(vec2(vS * 1.6, vUv.y * 5.0 - uTime * 2.2)) * 0.6 + wn(vec2(vS * 4.5, vUv.y * 11.0 - uTime * 4.0)) * 0.4;
          vec3 c = mix(vec3(0.02, 0.17, 0.27), vec3(0.05, 0.46, 0.58), smoothstep(0.05, 0.5, vUv.y) * (0.6 + 0.6 * n));
          float foam = smoothstep(0.40, 0.52, vUv.y + (n - 0.5) * 0.3) * smoothstep(0.86, 0.66, vUv.y) + smoothstep(0.9, 1.0, vUv.y + (n - 0.5) * 0.2) + (1.0 - smoothstep(0.05, 0.6, vM));
          c = mix(c, vec3(0.90, 0.98, 1.05), clamp(foam, 0.0, 1.0) * (0.55 + 0.6 * n));
          gl_FragColor = vec4(c, uA * smoothstep(0.04, 0.25, vM) * smoothstep(0.0, 0.12, vUv.y) * 0.95); ${OUT} }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 3;
  return m;
}

export function setRingWave(m: THREE.Mesh, w: RingWaveView): void {
  const k = (m.material as THREE.ShaderMaterial).uniforms;
  k.uR.value = u(w.r);
  k.uGap.value = w.gap;
  k.uA.value = w.alpha;
  (k.uGaps.value as THREE.Vector3).set(w.gaps[0] ?? 99, w.gaps[1] ?? w.gaps[0] ?? 99, w.gaps[2] ?? w.gaps[0] ?? 99);
}

/** A bolt of lightning from the clouds to a point on the ground, with a branch or two. */
export function skyBolt(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  // Ribbons facing the camera: bright in the middle, nothing at the edges.
  const ribbon = (pts: THREE.Vector3[], half: number, c: [number, number, number]) => {
    pts.forEach((p, i) => {
      const s = pos.length / 3;
      for (const e of [-1, 0, 1]) {
        pos.push(p.x + e * half * (1 - (0.5 * i) / pts.length), p.y, p.z);
        col.push(...(e ? [0, 0, 0] : c));
      }
      if (i < pts.length - 1) for (const o of [0, 1]) idx.push(s + o, s + o + 1, s + o + 3, s + o + 1, s + o + 4, s + o + 3);
    });
  };
  const path = (from: THREE.Vector3, to: THREE.Vector3, n: number, jag: number): THREE.Vector3[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const p = from.clone().lerp(to, i / n);
      if (i > 0 && i < n) p.x += (Math.random() - 0.5) * jag;
      return p;
    });
  const top = new THREE.Vector3((Math.random() - 0.5) * 9, 30, -6);
  const main = path(top, new THREE.Vector3(0, 0, 0), 15, 2.6);
  const draw = (pts: THREE.Vector3[], k: number) => {
    ribbon(pts, 1.5 * k, [0.30, 0.42, 1.0]);
    ribbon(pts, 0.24 * k, [6, 6.4, 7.5]);
  };
  draw(main, 1);
  for (let i = 0; i < 3; i++) {
    const from = main[3 + Math.floor(Math.random() * 7)];
    draw(path(from, from.clone().add(new THREE.Vector3((Math.random() < 0.5 ? -1 : 1) * (2.5 + Math.random() * 4), -4 - Math.random() * 5, 0)), 6, 1.3), 0.5);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.frustumCulled = false;
  m.renderOrder = 8;
  return m;
}

/** Current crawling over the ground (or all over a puddle) after a strike. `uT` 0 → 1. */
export function charge(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const m = new THREE.Mesh(
    geo('charge', () => new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: SHARED.uTime, uT: { value: 0 } },
      vertexShader: 'varying vec2 vQ; varying vec2 vP; void main() { vQ = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec2 vQ; varying vec2 vP; uniform float uTime, uT; ${NOISE}
        void main() { float r = length(vQ); if (r > 1.0) discard; float t = floor(uTime * 18.0);
          float n = wn(vP * 1.3 + t * 3.1) + 0.5 * wn(vP * 3.1 - t * 2.3); float arc = pow(1.0 - min(1.0, abs(n - 0.75) * 7.0), 4.0);
          float m2 = wn(vP * 2.0 - t * 1.7) + 0.5 * wn(vP * 4.3 + t); arc += 0.7 * pow(1.0 - min(1.0, abs(m2 - 0.75) * 8.0), 4.0);
          float fade = (1.0 - uT) * smoothstep(1.0, 0.85, r);
          gl_FragColor = vec4((vec3(0.9, 1.2, 2.8) * arc + vec3(0.10, 0.18, 0.55) * (1.0 - uT)) * fade, 1.0); }`,
    }),
  );
  m.position.y = 0.09;
  m.renderOrder = 2;
  return m;
}

/** A splash of mud left on the ground. */
export function mudStain(r: number): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const m = new THREE.Mesh(
    geo('stain', () => new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)),
    new THREE.MeshBasicMaterial({ map: cloudTexture(), color: 0x4a2c16, transparent: true, opacity: 0.9, depthWrite: false }),
  );
  m.scale.setScalar(r);
  m.rotation.y = Math.random() * 6.28;
  m.position.y = 0.06;
  return m;
}

/** One of everything here, for the graphics card to get ready. */
export function wetSamples(biome: string): THREE.Object3D[] {
  if (biome === 'geysers') return [Object.assign(jet(), { visible: true }), mudStain(1)];
  if (biome === 'fiord') return [skyBolt(), charge(), ringWave(), mudStain(1), glow(0xbcd0ff, 2, 1)];
  return [];
}
