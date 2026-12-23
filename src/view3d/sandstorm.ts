import * as THREE from 'three';
import { cloudTexture } from './atmosphere';
import { SHARED } from './pbr';

/** Sand driven across the Desert: streaks close by, and banks of dust rolling behind them. */
export class Sandstorm {
  readonly group = new THREE.Group();
  private uniforms = { uTime: SHARED.uTime, uO: { value: new THREE.Vector3() }, uW: { value: new THREE.Vector2(1, 0) }, uK: { value: 0 } };
  private banks: { obj: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; x: number; z: number; v: number; s: number }[] = [];

  constructor() {
    const n = 1300;
    const pos = new Float32Array(n * 6);
    const end = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const p = [Math.random(), Math.random(), Math.random()];
      pos.set([...p, ...p], i * 6);
      end[i * 2 + 1] = 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    const streaks = new THREE.LineSegments(
      g,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: this.uniforms,
        vertexShader: `attribute float aEnd; uniform float uTime, uK; uniform vec3 uO; uniform vec2 uW; varying float vA;
          void main() { float k = fract(position.x * 17.3 + position.z * 5.1); vec3 box = vec3(64.0, 7.0, 50.0); vec3 p = position * box;
            p.xz += uW * uTime * (24.0 + 16.0 * k); p.y += 0.3 * sin(uTime * 3.0 + k * 40.0);
            p.xz = mod(p.xz - uO.xz, box.xz) + uO.xz - box.xz * 0.5;
            p.xz -= uW * aEnd * (1.0 + 1.6 * k);
            vA = uK * (0.25 + 0.5 * k) * (1.0 - aEnd); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
        fragmentShader: 'varying float vA; void main() { gl_FragColor = vec4(1.0, 0.86, 0.62, vA); }',
      }),
    );
    streaks.frustumCulled = false;
    streaks.renderOrder = 8;
    this.group.add(streaks);
    const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    for (let i = 0; i < 14; i++) {
      const obj = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: cloudTexture(), color: 0xd8a868, transparent: true, opacity: 0, depthWrite: false, fog: false }));
      obj.renderOrder = 6;
      obj.position.y = 1.2 + (i % 4) * 0.7;
      obj.rotation.y = i * 1.7;
      this.banks.push({ obj, x: Math.random() * 70, z: Math.random() * 54, v: 8 + Math.random() * 7, s: 17 + Math.random() * 13 });
      this.group.add(obj);
    }
  }

  update(t: number, focus: THREE.Vector3, level: number, wind: number): void {
    this.group.visible = level > 0.01;
    if (!this.group.visible) return;
    const { uO, uW, uK } = this.uniforms;
    uO.value.copy(focus);
    uW.value.set(Math.cos(wind), Math.sin(wind));
    uK.value = level;
    const wrap = (v: number, n: number) => ((v % n) + n) % n;
    for (const b of this.banks) {
      const x = wrap(b.x + uW.value.x * b.v * t - focus.x, 70) - 35;
      const z = wrap(b.z + uW.value.y * b.v * t - focus.z, 54) - 27;
      b.obj.position.x = focus.x + x;
      b.obj.position.z = focus.z + z;
      b.obj.scale.set(b.s, 1, b.s * 0.7);
      // Thin around the kiwi, so the fight stays easy to read.
      const near = Math.min(1, Math.hypot(x, z) / 14);
      b.obj.material.opacity = level * 0.62 * (0.35 + 0.65 * near) * Math.min(1, (35 - Math.abs(x)) / 9, (27 - Math.abs(z)) / 9);
    }
  }
}
