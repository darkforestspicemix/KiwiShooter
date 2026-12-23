import * as THREE from 'three';
import { cloudTexture } from './atmosphere';

interface P {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  born: number; life: number;
  size: number; grow: number;
  r: number; g: number; b: number; a: number;
  gravity: number; drag: number;
}

export interface Burst {
  n: number;
  at: THREE.Vector3;
  color: number;
  /** Outward and upward speed, units/s. */
  speed: number;
  up?: number;
  size: number;
  grow?: number;
  life: number;
  alpha?: number;
  gravity?: number;
  drag?: number;
  spread?: number;
  /** Colours above 1 glow. */
  gain?: number;
}

/** A fixed pool of soft particles in one draw call: sparks (light) or smoke. */
export class Particles {
  readonly points: THREE.Points;
  private list: P[] = [];
  private pos: THREE.BufferAttribute;
  private col: THREE.BufferAttribute;
  private size: THREE.BufferAttribute;
  private last = 0;

  constructor(private max: number, kind: 'spark' | 'smoke') {
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(max * 3), 3);
    this.col = new THREE.BufferAttribute(new Float32Array(max * 4), 4);
    this.size = new THREE.BufferAttribute(new Float32Array(max), 1);
    g.setAttribute('position', this.pos);
    g.setAttribute('aColor', this.col);
    g.setAttribute('aSize', this.size);
    this.points = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: kind === 'spark' ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: { uPx: { value: 900 }, uMap: { value: cloudTexture() } },
        vertexShader: 'attribute vec4 aColor; attribute float aSize; uniform float uPx; varying vec4 vC; void main() { vC = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; vec4 near = projectionMatrix * (mv + vec4(0.0, 0.0, aSize * 0.6, 0.0)); gl_Position.z = near.z / near.w * gl_Position.w; /* or the ground would cut big puffs off in a straight line */ gl_PointSize = aSize * uPx * 1.45 / -mv.z; }',
        fragmentShader:
          kind === 'spark'
            ? 'varying vec4 vC; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d); gl_FragColor = vec4(vC.rgb * a * a * vC.a, 1.0); }'
            : 'varying vec4 vC; uniform sampler2D uMap; void main() { float a = texture2D(uMap, gl_PointCoord).a * 1.5 * vC.a; gl_FragColor = vec4(vC.rgb, min(a, 1.0)); }',
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = kind === 'spark' ? 9 : 8;
  }

  burst(b: Burst, now: number): void {
    const c = new THREE.Color(b.color).multiplyScalar(b.gain ?? 1);
    for (let i = 0; i < b.n; i++) {
      if (this.list.length >= this.max) this.list.shift();
      const a = Math.random() * Math.PI * 2;
      const s = b.speed * (0.3 + 0.7 * Math.random());
      const o = (b.spread ?? 0.2) * Math.random();
      this.list.push({
        x: b.at.x + Math.cos(a) * o, y: b.at.y + Math.random() * 0.2, z: b.at.z + Math.sin(a) * o,
        vx: Math.cos(a) * s, vy: (b.up ?? b.speed) * (0.2 + 0.8 * Math.random()), vz: Math.sin(a) * s,
        born: now, life: b.life * (0.6 + 0.6 * Math.random()), size: b.size * (0.6 + 0.8 * Math.random()), grow: b.grow ?? 0,
        r: c.r, g: c.g, b: c.b, a: b.alpha ?? 1, gravity: b.gravity ?? 9, drag: b.drag ?? 1.5,
      });
    }
  }

  update(now: number, viewHeight: number): void {
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    (this.points.material as THREE.ShaderMaterial).uniforms.uPx.value = viewHeight;
    this.list = this.list.filter((p) => now - p.born < p.life);
    this.list.forEach((p, i) => {
      const t = (now - p.born) / p.life;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vz *= k;
      p.vy = p.vy * k - p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.05) {
        p.y = 0.05;
        p.vy *= -0.35;
      }
      this.pos.setXYZ(i, p.x, p.y, p.z);
      this.col.setXYZW(i, p.r, p.g, p.b, p.a * (1 - t) * Math.min(1, t * 12));
      this.size.setX(i, p.size * (1 + p.grow * t));
    });
    this.points.geometry.setDrawRange(0, this.list.length);
    this.pos.needsUpdate = this.col.needsUpdate = this.size.needsUpdate = true;
  }

  clear(): void {
    this.list = [];
  }
}
