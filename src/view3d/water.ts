import * as THREE from 'three';
import { SHARED } from './pbr';

/** The plane starts this far before the waterline, leaving room for the foam to wander. */
export const SHORE = 1.2;

/**
 * Water: moving ripples, sky reflection, sun glitter, and foam that laps along the shore.
 * `shore` is where the water's near edge is (v = 0 on the plane's uv) in units from that edge.
 */
export function waterMaterial(o: { deep: number; shallow: number; sky: number; sun: THREE.Vector3; opacity: number; foam: number; depth: number; round?: boolean }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: SHARED.uTime,
      uDeep: { value: new THREE.Color(o.deep) },
      uShallow: { value: new THREE.Color(o.shallow) },
      uSky: { value: new THREE.Color(o.sky) },
      uSun: { value: o.sun.clone().normalize() },
      uOpacity: { value: o.opacity },
      uFoam: { value: o.foam },
      uDepth: { value: o.depth },
      uRound: { value: o.round ? 1 : 0 },
    },
    vertexShader: `varying vec3 vW; varying vec2 vUv; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vW; varying vec2 vUv;
      uniform float uTime, uOpacity, uFoam, uDepth, uRound; uniform vec3 uDeep, uShallow, uSky, uSun;
      float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float wave(vec2 p) { float t = uTime;
        return n(p * 0.55 + vec2(t * 0.35, -t * 0.5)) + 0.5 * n(p * 1.3 + vec2(-t * 0.6, -t * 0.4)) + 0.25 * n(p * 3.1 + vec2(t * 0.8, t * 0.5)); }
      void main() {
        vec2 p = vW.xz; float e = 0.12;
        float a = wave(p); vec3 N = normalize(vec3(a - wave(p + vec2(e, 0.0)), e * 1.5, a - wave(p + vec2(0.0, e))));
        vec3 V = normalize(cameraPosition - vW);
        float fr = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
        float edge = uRound > 0.5 ? (1.0 - length(vUv * 2.0 - 1.0)) * uDepth : (1.0 - vUv.y) * uDepth;
        float wob = (n(p * 0.5 + uTime * 0.2) - 0.5) * 1.6 + (n(p * 2.3 - uTime * 0.3) - 0.5) * 0.5;
        float d = uRound > 0.5 ? edge + wob * 0.12 : edge - ${SHORE.toFixed(1)} + wob;
        float deep = smoothstep(0.0, uRound > 0.5 ? 1.0 : 9.0, d);
        vec3 c = mix(uShallow, uDeep, deep) * (0.75 + 0.35 * a);
        c = mix(c, uSky, clamp(fr * 1.6, 0.0, 0.8));
        vec3 H = normalize(uSun + V);
        c += vec3(1.0, 0.86, 0.62) * pow(max(dot(N, H), 0.0), 520.0) * 3.5;
        float lace = smoothstep(0.52, 0.75, n(p * 2.4 + uTime * 0.25) * 0.6 + n(p * 5.5 - uTime * 0.2) * 0.4);
        float line = smoothstep(1.1, 0.0, abs(d - 0.55)) + 0.6 * smoothstep(0.7, 0.0, abs(d - 2.6 - sin(uTime * 0.6) * 0.8)) * lace;
        float f = clamp(line * (0.45 + lace), 0.0, 1.0) * uFoam;
        f = max(f, smoothstep(1.15, 1.45, a) * 0.25 * uFoam);
        c = mix(c, vec3(0.92, 0.97, 0.98), f);
        float alpha = mix(uOpacity * (0.35 + 0.65 * deep), 1.0, f * 0.9) * smoothstep(-0.05, 0.25, d);
        gl_FragColor = vec4(c, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

let ice: THREE.CanvasTexture | null = null;

/** Cracked, frosted lake ice: colour with a soft irregular shoreline in its alpha. */
export function iceTexture(): THREE.CanvasTexture {
  if (ice) return ice;
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d')!;
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const g = x.createRadialGradient(S / 2, S / 2, S * 0.05, S / 2, S / 2, S * 0.5);
  g.addColorStop(0, '#2f6076');
  g.addColorStop(0.6, '#4a869c');
  g.addColorStop(1, '#b9d9e6');
  x.fillStyle = g;
  x.fillRect(0, 0, S, S);
  for (let i = 0; i < 240; i++) {
    const r = 10 + rnd() * 70;
    const px = rnd() * S;
    const py = rnd() * S;
    const f = x.createRadialGradient(px, py, 0, px, py, r);
    f.addColorStop(0, `rgba(225,242,250,${0.05 + rnd() * 0.12})`);
    f.addColorStop(1, 'rgba(225,242,250,0)');
    x.fillStyle = f;
    x.fillRect(px - r, py - r, r * 2, r * 2);
  }
  const crack = (px: number, py: number, a: number, len: number, w: number) => {
    x.beginPath();
    x.moveTo(px, py);
    for (let i = 0; i < len; i++) {
      a += (rnd() - 0.5) * 0.7;
      px += Math.cos(a) * 16;
      py += Math.sin(a) * 16;
      x.lineTo(px, py);
      if (w > 1.2 && rnd() < 0.13) {
        const [bx, by, ba] = [px, py, a + (rnd() < 0.5 ? 1 : -1) * (0.6 + rnd() * 0.5)];
        x.stroke();
        crack(bx, by, ba, len * 0.45, w * 0.55);
        x.beginPath();
        x.moveTo(px, py);
      }
      x.lineWidth = w;
      x.strokeStyle = `rgba(236,248,255,${0.35 + rnd() * 0.4})`;
    }
    x.stroke();
  };
  for (let i = 0; i < 11; i++) crack(rnd() * S, rnd() * S, rnd() * 6.28, 34, 1.5 + rnd() * 2.5);
  // Shoreline: solid inside, ragged snowy edge outside.
  x.globalCompositeOperation = 'destination-in';
  x.beginPath();
  for (let i = 0; i <= 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const r = S * (0.468 + 0.016 * Math.sin(a * 5 + 1) + 0.010 * Math.sin(a * 13) + 0.005 * Math.sin(a * 29));
    x.lineTo(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r);
  }
  x.filter = 'blur(6px)';
  x.fillStyle = '#fff';
  x.fill();
  ice = new THREE.CanvasTexture(c);
  ice.colorSpace = THREE.SRGBColorSpace;
  ice.anisotropy = 4;
  return ice;
}
