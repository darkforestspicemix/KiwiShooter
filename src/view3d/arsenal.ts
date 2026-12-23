import * as THREE from 'three';
import { cloudTexture } from './atmosphere';
import { glow, glowMap } from './glow';
import { geo } from './materials';
import { SHARED } from './pbr';

/** What the Volcano, the Geyser Fields and the Stormy Fiord have the kiwi throw, and what their animals throw back. */

function part(geometry: THREE.BufferGeometry, material: THREE.Material, cast = true): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

const lathe = (key: string, profile: [number, number][], n = 24) => geo(key, () => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), n));

function puff(color: THREE.ColorRepresentation, size: number, opacity: number, additive = false): THREE.Sprite {
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTexture(), color, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, rotation: Math.random() * 6.28 }));
  m.scale.setScalar(size);
  return m;
}

/** A lick of fire. It swells as it goes: `userData.swell` = [from, to, ms]. */
export function flameShot(hostile = false): THREE.Object3D {
  const g = new THREE.Group();
  const [out, mid] = hostile ? [0xff2408, 0xff6a14] : [0xff4a08, 0xff9a20];
  const rows: [number, number, THREE.ColorRepresentation, number][] = [[-0.6, 2.3, out, 0.6], [0, 2.1, mid, 0.75], [0.35, 1.3, new THREE.Color(mid).lerp(new THREE.Color(0xfff0b0), 0.6).multiplyScalar(1.6), 0.8]];
  for (const [x, size, color, opacity] of rows) {
    const m = puff(color, size, opacity, true);
    m.position.set(x, 1, 0);
    g.add(m);
  }
  const halo = glow(out, 2.2, 0.35);
  halo.position.y = 0.9;
  g.add(halo);
  g.userData.swell = hostile ? [0.55, 1.35, 520] : [0.5, 1.5, 420];
  return g;
}

/** A fan of hot steam: thick and white at the front. */
export function steamShot(): THREE.Object3D {
  const g = new THREE.Group();
  for (const [x, z, size, opacity] of [[0.1, 0, 1.5, 0.85], [-0.55, 0.22, 1.4, 0.6], [-0.5, -0.24, 1.3, 0.55], [-1.15, 0, 1.2, 0.35]]) {
    const m = puff(0xf2fbff, size, opacity);
    m.position.set(x, 1, z);
    g.add(m);
  }
  const halo = glow(0x9adcf0, 1.7, 0.3);
  halo.position.y = 1;
  g.add(halo);
  g.userData.swell = [0.5, 1.55, 400];
  return g;
}

/** A jagged splinter of lightning. */
export function sparkShot(): THREE.Object3D {
  const g = new THREE.Group();
  const bolt = new THREE.Group();
  const shape = geo('sparkBolt', () => {
    const pts = [[0.75, 0], [0.32, 0.17], [0.38, 0.03], [-0.05, 0.2], [0.04, 0.02], [-0.8, 0.06], [-0.15, -0.1], [-0.2, 0.04], [0.2, -0.16], [0.14, -0.01]].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.ShapeGeometry(new THREE.Shape(pts)).rotateX(-Math.PI / 2);
  });
  for (const [gain, size, opacity, color] of [[2.2, 1.35, 0.55, 0x3a8cff], [3.4, 0.95, 1, 0xd8f0ff]]) {
    const m = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(gain), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.scale.setScalar(size);
    bolt.add(m);
  }
  const halo = glow(0x4aa8ff, 2, 0.7);
  for (const m of [bolt, halo]) m.position.y = 1.1;
  g.add(bolt, halo);
  g.userData.flicker = bolt;
  return g;
}

/** What comes out of a bombardier beetle: boiling, yellow, and bad for feathers. */
export function acidShot(): THREE.Object3D {
  const g = new THREE.Group();
  for (const [x, size, color, opacity] of [[0, 1.0, 0xffe860, 0.95], [-0.42, 0.85, 0xe8a020, 0.8], [-0.8, 0.6, 0xc07018, 0.55]]) {
    const m = puff(color, size, opacity);
    m.position.set(x, 1, 0);
    g.add(m);
  }
  const halo = glow(0xff4a20, 1.8, 0.65);
  halo.position.y = 1;
  g.add(halo);
  g.userData.swell = [0.7, 1.35, 600];
  return g;
}

const crust = () =>
  new THREE.ShaderMaterial({
    uniforms: { uTime: SHARED.uTime },
    vertexShader: 'varying vec3 vP; varying vec3 vN; void main() { vP = position; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vP; varying vec3 vN; uniform float uTime;
      float h(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      void main() { vec3 q = vP * 3.4; vec3 c = floor(q); float a = 9.0, b = 9.0;
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) { vec3 o = c + vec3(float(i), float(j), float(k)); vec3 r = o + vec3(h(o), h(o + 7.1), h(o + 13.7)) - q; float d = dot(r, r); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
        float seam = smoothstep(0.13, 0.01, sqrt(b) - sqrt(a)); float lit = 0.35 + 0.65 * max(0.0, dot(normalize(vN), normalize(vec3(0.3, 0.8, 0.5))));
        vec3 hot = mix(vec3(1.5, 0.16, 0.01), vec3(2.6, 0.75, 0.08), seam * seam) * (0.85 + 0.15 * sin(uTime * 9.0 + vP.x * 6.0));
        gl_FragColor = vec4(mix(vec3(0.075, 0.045, 0.04) * lit, hot, seam), 1.0); }`,
  });

/** A lump of rock that hasn't set yet. */
export function lavaBall(): THREE.Object3D {
  const g = new THREE.Group();
  const ball = part(geo('lavaBall', () => new THREE.IcosahedronGeometry(0.62, 4)), crust());
  g.add(ball, glow(0xff5a14, 3.4, 0.7));
  g.userData.tumble = ball;
  return g;
}

const stone = () => new THREE.MeshStandardMaterial({ color: 0xd8c4a0, roughness: 0.85 });

/** The Pocket Geyser: a small stone cone with a copper collar and hot water in it. */
export function pocketGeyser(): THREE.Object3D {
  const g = new THREE.Group();
  g.add(part(lathe('pocketCone', [[0, 0], [0.92, 0], [0.86, 0.12], [0.6, 0.34], [0.46, 0.68], [0.5, 0.86], [0.42, 0.9], [0.32, 0.74], [0, 0.7]]), stone()));
  g.add(part(geo('pocketRing', () => new THREE.TorusGeometry(0.5, 0.075, 10, 28).rotateX(Math.PI / 2).translate(0, 0.62, 0)), new THREE.MeshStandardMaterial({ color: 0xc06a30, roughness: 0.3, metalness: 0.8 })));
  const water = new THREE.Mesh(geo('pocketWater', () => new THREE.CircleGeometry(0.38, 20).rotateX(-Math.PI / 2).translate(0, 0.8, 0)), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.5, 1.8) }));
  const halo = glow(0x5ad8f0, 2.6, 0.5);
  halo.position.y = 0.9;
  halo.material.depthTest = false;
  g.add(water, halo);
  return g;
}

/** The Storm Buoy: red and white, a cage on top, and a storm shut up in it. `userData.orb` flickers. */
export function stormBuoy(): THREE.Object3D {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xd8321e, roughness: 0.4 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf0ece0, roughness: 0.45 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x4a525c, roughness: 0.4, metalness: 0.7 });
  g.add(part(lathe('buoyHull', [[0, 0], [0.66, 0.02], [0.95, 0.24], [0.95, 0.42], [0.78, 0.6]]), red));
  g.add(part(lathe('buoyBand', [[0.78, 0.6], [0.6, 0.98], [0.52, 1.14]]), white));
  g.add(part(lathe('buoyTop', [[0.52, 1.14], [0.44, 1.3], [0, 1.32]]), red));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const bar = part(geo('buoyBar', () => new THREE.CylinderGeometry(0.035, 0.035, 0.95, 6)), iron, false);
    bar.position.set(Math.cos(a) * 0.36, 1.74, Math.sin(a) * 0.36);
    g.add(bar);
  }
  const cap = part(lathe('buoyCap', [[0.46, 2.2], [0.3, 2.36], [0.05, 2.44], [0.035, 2.9], [0, 2.92]]), iron);
  const orb = new THREE.Mesh(geo('buoyOrb', () => new THREE.IcosahedronGeometry(0.25, 2).translate(0, 1.76, 0)), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 2.6, 4) }));
  const halo = glow(0x5ab4ff, 4.2, 0.65);
  halo.position.y = 1.8;
  halo.material.depthTest = false;
  g.add(cap, orb, halo);
  g.userData.orb = halo;
  return g;
}

/** A toad's tongue: a wet pink ribbon, thicker at the tip. Unit length along +X; scale x to stretch it. */
export function tongue(): THREE.Object3D {
  const g = new THREE.Group();
  const pink = new THREE.MeshStandardMaterial({ color: 0xe8566a, roughness: 0.16, emissive: 0x8a1c30, emissiveIntensity: 0.7 });
  const rope = part(geo('tongueRope', () => new THREE.CylinderGeometry(0.17, 0.13, 1, 10).rotateZ(-Math.PI / 2).translate(0.5, 0, 0)), pink);
  const tip = part(geo('tongueTip', () => new THREE.SphereGeometry(0.4, 18, 12).scale(1.15, 0.7, 1)), pink);
  g.add(rope, tip);
  g.userData = { rope, tip };
  return g;
}

/** What is left of a bombardier beetle, about to go off. */
export function beetleShell(): THREE.Object3D {
  const g = new THREE.Group();
  const blue = new THREE.MeshStandardMaterial({ color: 0x0c4260, roughness: 0.3, emissive: 0xff5a10, emissiveIntensity: 0.2 });
  for (const z of [1, -1]) {
    const half = part(geo('shellHalf', () => new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.92, 0.55, 0.42)), blue);
    half.position.z = 0.36 * z;
    half.rotation.x = 0.16 * z;
    g.add(half);
  }
  const hot = glow(0xffa020, 2.4, 0.4);
  hot.position.y = 0.4;
  hot.material.depthTest = false;
  g.add(hot);
  g.userData = { skin: blue, hot };
  return g;
}

/** Hot light on the ground, for whatever lies there burning. */
export function heatPool(r: number, color: number): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const m = new THREE.Mesh(geo('heatPool', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ map: glowMap(), color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.scale.setScalar(r * 4.4);
  m.position.y = 0.07;
  return m;
}
