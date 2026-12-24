import * as THREE from 'three';
import { WEAPONS } from '../config/balance';
import { PX_PER_UNIT } from './coords';
import { cloudTexture } from './atmosphere';
import { glow } from './glow';
import { geo } from './materials';
import { leafShape } from './terrain';

/** What the kiwi throws in the Winter Alps, on the Coast and in the Autumn Forest, and what is thrown back. */

function part(geometry: THREE.BufferGeometry, material: THREE.Material, cast = true): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

const ball = (r: number, detail = 20) => geo(`oddBall:${r}:${detail}`, () => new THREE.SphereGeometry(r, detail, Math.round(detail * 0.7)));
const lathe = (key: string, profile: [number, number][], n = 28) => geo(key, () => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), n));
const lit = (color: number, roughness = 0.6, shine = 0) => new THREE.MeshStandardMaterial({ color, roughness, emissive: color, emissiveIntensity: shine });

function puff(color: THREE.ColorRepresentation, size: number, opacity: number): THREE.Sprite {
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTexture(), color, transparent: true, opacity, depthWrite: false, rotation: Math.random() * 6.28 }));
  m.scale.setScalar(size);
  return m;
}

/** Points spread evenly over a ball. */
const around = (n: number) => Array.from({ length: n }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / n;
  const a = i * 2.39996;
  return new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y));
});

/** A gust full of snow. */
export function flurryShot(): THREE.Object3D {
  const g = new THREE.Group();
  for (const [x, z, size, opacity] of [[0.1, 0, 1.25, 0.75], [-0.5, 0.2, 1.15, 0.5], [-0.95, -0.15, 1.0, 0.35]]) {
    const m = puff(0xdcf2ff, size, opacity);
    m.position.set(x, 1, z);
    g.add(m);
  }
  const flakes = new THREE.Group();
  const white = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 2.1, 2.5) });
  around(9).forEach((d, i) => {
    const m = part(geo('snowflake', () => new THREE.OctahedronGeometry(0.075)), white, false);
    m.position.copy(d).multiplyScalar(0.28 + (i % 3) * 0.12);
    flakes.add(m);
  });
  const halo = glow(0x7cc8ff, 1.8, 0.45);
  for (const m of [flakes, halo]) m.position.y = 1;
  g.add(flakes, halo);
  g.userData.spinner = flakes;
  g.userData.swell = [0.6, 1.3, 420];
  return g;
}

/** Packed by a hare: hard, and with the red edge of everything that hurts the kiwi. */
export function snowballShot(): THREE.Object3D {
  const g = new THREE.Group();
  const m = part(geo('packedSnow', () => new THREE.IcosahedronGeometry(0.3, 2)), lit(0xeaf4ff, 0.8, 0.35));
  m.position.y = 1;
  const halo = glow(0xff4a20, 1.9, 0.7);
  halo.position.y = 1;
  const tail = puff(0xe4f2ff, 0.9, 0.5);
  tail.position.set(-0.5, 1, 0);
  g.add(m, halo, tail);
  return g;
}

/** Two halves of a claw, coming together. */
export function pincerShot(): THREE.Object3D {
  const g = new THREE.Group();
  const red = lit(0xe8481c, 0.35, 0.45);
  const tip = lit(0xffe0b8, 0.4, 0.5);
  for (const s of [1, -1]) {
    const half = new THREE.Group();
    const arc = part(geo('pincerArc', () => new THREE.TorusGeometry(0.62, 0.17, 10, 20, 2.1).rotateX(-Math.PI / 2)), red);
    arc.scale.set(1.15, 1.3, 0.75);
    const point = part(geo('pincerTip', () => new THREE.ConeGeometry(0.15, 0.5, 10).rotateZ(-Math.PI / 2)), tip);
    point.position.set(0.76, 0, 0.05);
    point.rotation.y = -0.9;
    half.add(arc, point);
    for (let i = 0; i < 3; i++) {
      const tooth = part(geo('pincerTooth', () => new THREE.ConeGeometry(0.07, 0.2, 6).rotateX(-Math.PI / 2)), tip, false);
      tooth.position.set(0.35 - i * 0.28, 0, 0.3 + i * 0.03);
      half.add(tooth);
    }
    half.position.y = 1;
    half.scale.z = s;
    g.add(half);
  }
  const halo = glow(0xff6a30, 2.3, 0.45);
  halo.position.y = 1;
  g.add(halo);
  return g;
}

/** An armful of dry leaves going round and round. */
export function whirlShot(): THREE.Object3D {
  const g = new THREE.Group();
  const spin = new THREE.Group();
  const colors = [0xe0481c, 0xf0b428, 0xc83a14, 0xe88a20];
  const mats = colors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, side: THREE.DoubleSide, emissive: c, emissiveIntensity: 0.5 }));
  for (let i = 0; i < 22; i++) {
    const t = i / 21;
    const a = i * 2.4;
    const r = 0.35 + t * 1.05;
    const m = part(leafShape(), mats[i % 4], i % 3 === 0);
    m.position.set(Math.cos(a) * r, 0.25 + t * 1.7, Math.sin(a) * r);
    m.rotation.set(i * 0.8, -a, i * 1.3);
    m.scale.setScalar(0.85);
    spin.add(m);
  }
  const halo = glow(0xf0a030, 3.2, 0.35);
  halo.position.y = 1;
  g.add(spin, halo);
  g.userData.whirl = spin;
  return g;
}

export function spineShot(): THREE.Object3D {
  const g = new THREE.Group();
  const m = part(geo('pufferSpine', () => new THREE.ConeGeometry(0.075, 0.95, 7).rotateZ(-Math.PI / 2)), lit(0xffe08a, 0.4, 0.9), false);
  const halo = glow(0xffc040, 1.2, 0.5);
  for (const o of [m, halo]) o.position.y = 0.9;
  g.add(m, halo);
  return g;
}

export function beeShot(): THREE.Object3D {
  const g = new THREE.Group();
  const bee = new THREE.Group();
  const gold = lit(0xffc020, 0.6, 0.5);
  const dark = lit(0x2a1a0a, 0.6);
  const body = part(ball(0.2), gold, false);
  body.scale.set(1.35, 1, 1);
  bee.add(body);
  for (const x of [-0.1, 0.08]) {
    const band = part(geo('beeBand', () => new THREE.TorusGeometry(0.185, 0.035, 6, 18).rotateY(Math.PI / 2)), dark, false);
    band.position.x = x;
    bee.add(band);
  }
  const head = part(ball(0.13), dark, false);
  head.position.x = 0.3;
  bee.add(head);
  const film = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
  const wings = new THREE.Group();
  for (const s of [1, -1]) {
    const w = part(geo('beeWing', () => new THREE.CircleGeometry(0.2, 12).scale(0.65, 1.2, 1).translate(0, 0.22, 0).rotateX(Math.PI / 2)), film, false);
    w.position.set(0, 0.15, 0.05 * s);
    w.scale.z = s;
    wings.add(w);
  }
  bee.add(wings);
  const halo = glow(0xffb020, 1.3, 0.4);
  for (const o of [bee, halo]) o.position.y = 1.15;
  g.add(bee, halo);
  g.userData.wings = wings;
  return g;
}

/** A pufferfish, sitting there looking harmless. `userData.fish` is what blows up, `userData.spines` what comes out of it. */
export function pufferfish(): THREE.Object3D {
  const g = new THREE.Group();
  const fish = new THREE.Group();
  const back = lit(0xe89a18, 0.4, 0.22);
  const belly = lit(0xfff0c8, 0.5, 0.15);
  const dark = lit(0x140c06, 0.15);
  fish.add(part(ball(0.62, 28), back));
  const under = part(ball(0.6, 28), belly);
  under.position.set(0.04, -0.07, 0);
  fish.add(under);
  for (const [x, y, z, r] of [[-0.25, 0.5, 0.18, 0.12], [0.1, 0.55, -0.16, 0.10], [-0.42, 0.36, -0.22, 0.13], [-0.05, 0.42, 0.42, 0.09], [-0.1, 0.4, -0.44, 0.1]]) {
    const spot = part(ball(1, 12), lit(0x8a4a0c, 0.5), false);
    spot.position.set(x, y, z);
    spot.scale.setScalar(r);
    fish.add(spot);
  }
  for (const s of [1, -1]) {
    const eye = part(ball(0.17, 16), lit(0xffffff, 0.2, 0.3), false);
    eye.position.set(0.43, 0.27, 0.27 * s);
    const pupil = part(ball(0.095, 12), dark, false);
    pupil.position.set(0.55, 0.29, 0.31 * s);
    const fin = part(geo('pufferFin', () => new THREE.ConeGeometry(0.2, 0.42, 10).scale(1, 1, 0.25).rotateX(Math.PI / 2)), lit(0xff7a28, 0.5, 0.3), false);
    fin.position.set(-0.05, 0, 0.72 * s);
    fin.rotation.y = 0.5 * s;
    fin.scale.z = -s;
    fish.add(eye, pupil, fin);
  }
  const mouth = part(geo('pufferMouth', () => new THREE.TorusGeometry(0.09, 0.045, 8, 16).rotateY(Math.PI / 2)), lit(0xff8a6a, 0.4, 0.2), false);
  mouth.position.set(0.62, 0.04, 0);
  const tail = part(geo('pufferTail', () => new THREE.ConeGeometry(0.3, 0.45, 12).scale(1, 1, 0.22).rotateZ(-Math.PI / 2)), lit(0xff7a28, 0.5, 0.3));
  tail.position.set(-0.78, 0.02, 0);
  fish.add(mouth, tail);
  const spines = new THREE.Group();
  const horn = lit(0xfff2c8, 0.4, 0.4);
  for (const d of around(34)) {
    if (d.x > 0.72) continue;
    const m = part(geo('pufferThorn', () => new THREE.ConeGeometry(0.05, 0.34, 6)), horn, false);
    m.position.copy(d).multiplyScalar(0.68);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    spines.add(m);
  }
  fish.add(spines);
  fish.position.y = 0.6;
  const halo = glow(0xffb030, 3, 0.35);
  halo.position.y = 0.6;
  halo.material.depthTest = false;
  // How close is close enough.
  const trip = new THREE.Mesh(geo('tripRing', () => new THREE.RingGeometry(0.94, 1, 56).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.6, depthWrite: false }));
  trip.scale.setScalar(WEAPONS.pufferMine.trip.px / PX_PER_UNIT);
  trip.position.y = 0.06;
  g.add(fish, halo, trip);
  g.userData = { fish, spines };
  return g;
}

/** A woven hive with a small dark door, and nobody at home in a good mood. */
export function beehive(): THREE.Object3D {
  const g = new THREE.Group();
  const straw = [lit(0xc88420, 0.9, 0.03), lit(0xa4640f, 0.9, 0.03)];
  const rows = 7;
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1);
    const r = 0.92 * Math.sqrt(1 - (t * 0.93) ** 2.3);
    const coil = part(geo(`hiveCoil:${i}`, () => new THREE.TorusGeometry(Math.max(0.1, r - 0.12), 0.165, 10, 30).rotateX(Math.PI / 2)), straw[i % 2]);
    coil.position.y = 0.16 + i * 0.245;
    g.add(coil);
  }
  g.add(part(lathe('hiveCore', [[0, 0.05], [0.8, 0.05], [0.78, 0.5], [0.66, 1.0], [0.4, 1.45], [0, 1.68]]), straw[1]));
  const door = part(ball(0.22, 16), lit(0x1c0e04, 0.9), false);
  door.position.set(0.78, 0.4, 0);
  door.scale.set(0.5, 1, 1);
  const honey = part(ball(0.12, 12), lit(0xffb010, 0.1, 0.9), false);
  honey.position.set(0.82, 0.12, 0.05);
  honey.scale.set(0.6, 1.5, 0.8);
  const halo = glow(0xffb030, 3.6, 0.16);
  halo.position.y = 0.9;
  halo.material.depthTest = false;
  g.add(door, honey, halo);
  return g;
}

/** A big snowball, one unit across the middle: scale it. `userData.ball` rolls. */
export function bigSnowball(): THREE.Object3D {
  const g = new THREE.Group();
  const shape = geo('bigSnowball', () => {
    const s = new THREE.IcosahedronGeometry(1, 5);
    const p = s.getAttribute('position');
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = 1 + 0.035 * Math.sin(v.x * 7 + v.y * 3) * Math.sin(v.y * 8 + 1) + 0.025 * Math.sin(v.z * 11 + v.x * 5);
      p.setXYZ(i, v.x * k, v.y * k, v.z * k);
    }
    s.computeVertexNormals();
    return s;
  });
  const inner = new THREE.Group();
  inner.add(part(shape, new THREE.MeshStandardMaterial({ color: 0xeef6ff, roughness: 0.9, emissive: 0x9ac4f0, emissiveIntensity: 0.16 })));
  // What it has picked up on the way: twigs and stones, so one can see it roll.
  const twig = lit(0x5a3a20, 0.9);
  const stone = lit(0x6a7684, 0.8);
  around(9).forEach((d, i) => {
    const m = part(i % 2 ? geo('ballStone', () => new THREE.DodecahedronGeometry(0.1)) : geo('ballTwig', () => new THREE.CylinderGeometry(0.028, 0.045, 0.5, 6)), i % 2 ? stone : twig, false);
    m.position.copy(d).multiplyScalar(0.98);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(d.y, d.z, d.x).normalize());
    inner.add(m);
  });
  g.add(inner);
  g.userData.ball = inner;
  return g;
}

/** A block of ice, one unit from the middle to the side: scale it to whoever is inside. */
export function iceBlock(): THREE.Object3D {
  const g = new THREE.Group();
  const shape = geo('iceBlock', () => {
    const s = new THREE.BoxGeometry(2.5, 1.7, 2, 3, 2, 3).toNonIndexed(); // longer than wide, as they are
    const p = s.getAttribute('position');
    const wob = (a: number, b: number, c: number) => 0.09 * Math.sin(a * 5.1 + b * 7.7 + c * 3.3);
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const round = 1 - 0.12 * Math.max(0, Math.hypot(x / 1.25, y, z) - 1.15);
      p.setXYZ(i, x * round + wob(y, z, x), (y * round + wob(z, x, y)) * 0.92 + 0.85, z * round + wob(x, y, z));
    }
    s.computeVertexNormals();
    return s;
  });
  const ice = part(shape, new THREE.MeshStandardMaterial({ color: 0x6cc0f8, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.42, emissive: 0x2a8ae0, emissiveIntensity: 0.35, flatShading: true, depthWrite: false }));
  const edges = new THREE.LineSegments(geo('iceEdges', () => new THREE.EdgesGeometry(shape, 24)), new THREE.LineBasicMaterial({ color: 0x4a98d0, transparent: true, opacity: 0.4 }));
  g.add(ice, edges);
  return g;
}

/** A lump of ink on its way. */
export function inkBlob(): THREE.Object3D {
  const g = new THREE.Group();
  const wet = lit(0x1c0c2c, 0.08, 0.6);
  for (const [x, y, z, r] of [[0, 0, 0, 0.42], [0.2, 0.18, 0.15, 0.22], [-0.24, -0.1, -0.16, 0.24], [-0.1, 0.26, -0.2, 0.17]]) {
    const m = part(ball(1, 14), wet);
    m.position.set(x, y, z);
    m.scale.setScalar(r);
    g.add(m);
  }
  g.add(glow(0xff4a20, 2.2, 0.55));
  return g;
}

/** A pool of ink, radius one. */
export function inkPool(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  const shape = geo('inkPool', () => {
    const s = new THREE.CircleGeometry(1, 72);
    const p = s.getAttribute('position');
    for (let i = 1; i < p.count; i++) {
      const a = Math.atan2(p.getY(i), p.getX(i));
      const k = 0.86 + 0.05 * Math.sin(a * 3 + 0.7) + 0.05 * Math.sin(a * 7) + 0.045 * Math.sin(a * 11 + 1.3);
      p.setXY(i, p.getX(i) * k, p.getY(i) * k);
    }
    return s.rotateX(-Math.PI / 2);
  });
  const m = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color: 0x150a22, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.88, depthWrite: false }));
  m.receiveShadow = true;
  return m;
}
