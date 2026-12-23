import * as THREE from 'three';
import type { CharacterRig } from './characters';
import { EIGHT, eightLegs } from './crawlers';
import { blink, clamp, ease, follow, gait, Limb, Spring, step, turn } from './motion';

/** How the scaly ones move (tools/art/reptiles.py). Same bones-at-rest rules as in rigged.ts. */

type State = Parameters<CharacterRig['animate']>[0];
type Moves = Pick<CharacterRig, 'animate' | 'flinch' | 'die'>;
type Bones = (name: string) => THREE.Object3D;

/** Turns lids about eyes that look `yaw` away from straight ahead. */
function lids(bone: Bones, yaw: number): (shut: number) => void {
  const [l, r] = [bone('lidL'), bone('lidR')];
  const [al, ar] = [new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), new THREE.Vector3(-Math.sin(yaw), 0, Math.cos(yaw))];
  return (shut) => {
    l.quaternion.setFromAxisAngle(al, -shut);
    r.quaternion.setFromAxisAngle(ar, -shut);
  };
}

// ---------------------------------------------------------------- snakes

interface Snake {
  /** Bones down the body, and how long each is. */
  n: number;
  seg: number;
  /** How far ahead of the middle of its hit circle the neck is. */
  ahead: number;
  /** Winding: how far to each side, and how long one full wave is. */
  wind: number;
  wave: number;
  /** How thick it is, 0 at the neck to 1 at the tip of the tail (as in tools/art/reptiles.py): that is how high its middle lies. */
  thick: (f: number) => number;
  hood?: boolean;
  rattle?: boolean;
  /** Alive with current: it trembles before it lets go. */
  live?: boolean;
}

const taper = (thin: number, fat: number, stretch: number, start: number, pow: number, less: number, from: number) => (f: number) =>
  thin + fat * Math.sin(Math.PI * Math.min(1, f * stretch + start)) ** pow - (less * Math.max(0, f - from)) / (1 - from);

export const SNAKES: Record<'rattler' | 'viper' | 'cobra' | 'eel', Snake> = {
  rattler: { n: 14, seg: 0.29, ahead: 1.0, wind: 0.26, wave: 2.1, thick: taper(0.125, 0.105, 1.02, 0.1, 0.9, 0.075, 0.7), rattle: true },
  viper: { n: 12, seg: 0.27, ahead: 0.85, wind: 0.3, wave: 1.9, thick: taper(0.125, 0.125, 1, 0.12, 0.8, 0.09, 0.72) },
  cobra: { n: 17, seg: 0.34, ahead: 1.2, wind: 0.36, wave: 3.0, thick: taper(0.15, 0.125, 0.95, 0.1, 0.9, 0.12, 0.66), hood: true },
  eel: { n: 14, seg: 0.3, ahead: 1.05, wind: 0.34, wave: 2.5, thick: taper(0.165, 0.085, 1, 0.22, 0.9, 0.13, 0.55), live: true },
};

/**
 * A snake follows its own head: the body lies along the line the neck has drawn over the ground, which is how real ones move.
 * Coiling and rearing pull it off that line.
 */
export function serpent(bone: Bones, size: number, how: Snake): Moves {
  const { n, seg } = how;
  const spine = Array.from({ length: n }, (_, i) => bone(`b${i}`));
  const leaf = Array.from({ length: n }, (_, i) => bone(`s${i}`));
  const [head, jaw, tongue] = ['head', 'jaw', 'tongue'].map(bone);
  const low = spine[0].position.y;
  const rest = Array.from({ length: n + 1 }, (_, i) => how.thick(i / n) * 0.9);
  const long = n * seg;
  const tongueAt = tongue.position.x;
  const seed = Math.random() * 10;
  const hit = new Spring(0, 200, 12);
  const nod = new Spring(0, 160, 13);
  // The line on the ground, newest point first, in the snake's own frame.
  let line: THREE.Vector2[] = [];
  const lie = () => {
    line = Array.from({ length: 60 }, (_, i) => new THREE.Vector2(how.ahead - i * 0.1, Math.sin(i * 0.34 + seed) * how.wind * Math.min(1, i / 8)));
  };
  lie();
  const pts = Array.from({ length: n + 1 }, () => new THREE.Vector3());
  let speed = 0;
  let dir = 0;
  let way = Math.random() * 3;
  let yaw0: number | null = null;
  let coil = 0;
  let rear = 0;
  let strike = 0;
  let dead = -1;
  let hood = 0;
  const [a, b, x, y, z, u] = Array.from({ length: 6 }, () => new THREE.Vector3());
  const m = new THREE.Matrix4();
  const [q, qp, qh] = Array.from({ length: 3 }, () => new THREE.Quaternion());
  /** Where the body is `s` behind the neck, along the line. */
  const along = (s: number, out: THREE.Vector3): THREE.Vector3 => {
    let left = s;
    for (let i = 1; i < line.length; i++) {
      const d = line[i].distanceTo(line[i - 1]);
      if (left <= d) return out.set(line[i - 1].x + ((line[i].x - line[i - 1].x) * left) / d, low, line[i - 1].y + ((line[i].y - line[i - 1].y) * left) / d);
      left -= d;
    }
    const e = line[line.length - 1];
    return out.set(e.x - left, low, e.y);
  };
  /** Wound up, the neck in an S above the coils, the tail stood on end. */
  const coiled = (s: number, t: number, out: THREE.Vector3): THREE.Vector3 => {
    const R = 0.56;
    if (s < 1.0) {
      const k = s / 1.0;
      return out.set(0.42 - 0.95 * ease(k) + 0.35 * Math.sin(k * Math.PI), 1.0 - 0.55 * ease(k), 0.05 * Math.sin(k * 6));
    }
    const end = long - 0.62;
    const w = Math.PI + (Math.min(s, end) - 1.0) / R;
    out.set(Math.cos(w) * R - 0.02, low + 0.26 * (1 - ease(s, 1.0, end - 0.6)), Math.sin(w) * R);
    if (s > end && how.rattle) out.add(a.set(Math.cos(w) * 0.12 + 0.03 * Math.sin(t * 60), (s - end) * 0.95, Math.sin(w) * 0.12 + 0.03 * Math.cos(t * 67)));
    return out;
  };
  /** Its front third stood straight up. */
  const reared = (s: number, t: number, out: THREE.Vector3): THREE.Vector3 => {
    const tall = 2.15;
    if (s > tall) return along(Math.max(0, s - tall + 1.5), out);
    const k = s / tall;
    const sway = Math.sin(t * 1.9 + seed) * 0.16 * (1 - k);
    return out.set(how.ahead - 0.95 + 0.42 * Math.cos(k * Math.PI * 1.15) - 0.25 * ease(k), low + (tall - 0.45) * (1 - k) ** 1.15, sway);
  };
  return {
    flinch: () => void (hit.v += 6),
    die: () => void (dead = 0),
    animate(s: State) {
      const dt = Math.max(1, s.dtMs);
      const t = s.time / 1000;
      speed = follow(speed, s.speed / size, dt, 45);
      if (s.speed > 0.4) dir += turn(dir, s.dir ?? 0) * (1 - Math.exp(-dt / 50));
      const yaw = s.yaw ?? 0;
      const turned = yaw0 === null ? 0 : turn(yaw0, yaw);
      yaw0 = yaw;
      if (dead >= 0) dead = Math.min(1, dead + dt / 380);
      const d = dead < 0 ? 0 : ease(dead);
      const wound = s.pose.endsWith('coiled') || s.pose.endsWith('charged');
      coil = follow(coil, wound ? 1 : 0, dt, wound ? 90 : 40);
      rear = follow(rear, s.pose.endsWith('reared') || (!how.rattle && !how.live && s.act === 'rear') ? 1 : 0, dt, s.act === 'lunge' ? 35 : 110);
      strike = follow(strike, s.act === 'lunge' ? 1 : 0, dt, 40);
      hood = follow(hood, clamp(rear + strike * 0.7), dt, 90);
      const h = hit.update(0, dt);

      // The ground slides and turns away beneath it.
      const go = (speed * dt) / 1000;
      const [mx, mz] = [Math.cos(dir) * go, -Math.sin(dir) * go];
      const [c, sn] = [Math.cos(-turned), Math.sin(-turned)];
      for (const p of line) {
        const px = p.x - mx;
        const pz = p.y - mz;
        p.set(px * c + pz * sn, -px * sn + pz * c);
      }
      way += go;
      const w = ease(speed, 0.2, 1.6) * (1 - strike);
      const side = Math.sin((way / how.wave) * Math.PI * 2) * how.wind * w;
      const nx = how.ahead + 0.12 * strike;
      const step_ = Math.hypot(line[0].x - nx, line[0].y - side);
      if (step_ > 2.5) lie(); // turned up somewhere else
      else if (step_ > 0.06) line.unshift(new THREE.Vector2(nx, side));
      if (line.length > 140) line.length = 140;

      for (let i = 0; i <= n; i++) {
        const at = i * seg;
        const p = along(at, pts[i]);
        p.y = rest[i];
        if (coil > 0.01) p.lerp(coiled(at, t, b), coil);
        if (rear > 0.01) p.lerp(reared(at, t, b), rear);
        if (how.live && wound) p.set(p.x + 0.025 * Math.sin(t * 71 + i * 2.1), p.y + 0.03 * Math.abs(Math.sin(t * 57 + i)), p.z + 0.025 * Math.cos(t * 64 + i * 1.7));
        p.y += 0.05 * w * Math.max(0, Math.sin(((way - at) / how.wave) * Math.PI * 4));
        if (i < 4) p.y += (0.16 - 0.04 * i) * (1 - coil) * (1 - rear) * (1 - d) * (0.6 + 0.12 * Math.sin(t * 2.1 + seed)); // head off the ground
      }
      // Every bone the same length, whatever the line does.
      for (let i = 0; i < n; i++) {
        a.copy(pts[i + 1]).sub(pts[i]);
        if (a.lengthSq() < 1e-6) a.set(-1, 0, 0);
        pts[i + 1].copy(pts[i]).addScaledVector(a.normalize(), seg);
        pts[i + 1].y = Math.max(rest[i + 1], pts[i + 1].y);
      }
      qp.identity();
      spine[0].position.copy(pts[0]);
      spine[0].position.y += 0.25 * d * low;
      for (let i = 0; i < n; i++) {
        x.copy(pts[i]).sub(pts[i + 1]).normalize();
        u.set(-x.y, 1 - Math.abs(x.y), 0); // belly to the ground; stood up, belly forward
        z.crossVectors(x, u).normalize();
        y.crossVectors(z, x);
        q.setFromRotationMatrix(m.makeBasis(x, y, z));
        if (d > 0) q.multiply(qh.setFromAxisAngle(a.set(1, 0, 0), d * Math.PI * (0.96 + 0.1 * Math.sin(i))));
        spine[i].quaternion.copy(qp.invert()).multiply(q);
        qp.copy(q);
        if (i === 0) qh.copy(q);
      }
      // The head looks ahead whatever the neck does.
      const drop = nod.update(-0.10 * rear - 0.05 * coil + 0.1 * strike, dt);
      q.setFromEuler(e0.set(h * 0.4 + d * 2.9, clamp(turned * 3, -0.4, 0.4) + (1 - rear) * Math.sin(t * 0.9 + seed) * 0.10, drop + Math.sin(t * 2.2 + seed) * 0.03));
      qh.setFromRotationMatrix(m.makeBasis(x.copy(pts[0]).sub(pts[1]).normalize(), y.crossVectors(z.crossVectors(x, u.set(-x.y, 1 - Math.abs(x.y), 0)).normalize(), x), z));
      if (d > 0) q.slerp(qh, d);
      head.quaternion.copy(qh.invert()).multiply(q);
      jaw.rotation.z = -1.05 * strike - 0.42 * rear * (0.6 + 0.4 * Math.sin(t * 3.1)) * (s.act === 'rear' ? 1.8 : 0.5) - 0.12 * coil - clamp(Math.abs(h) * 1.2, 0, 0.5) - 0.35 * d;
      const flick = d || strike > 0.3 ? 0 : Math.max(0, Math.sin(((t * 0.55 + seed) % 1) * Math.PI * 4.2)) * (((t * 0.55 + seed) % 1) < 0.24 ? 1 : 0);
      tongue.position.x = tongueAt - 0.55 * (1 - flick);
      tongue.rotation.z = Math.sin(t * 34) * 0.22 * flick;
      if (how.hood)
        for (let i = 0; i < 6; i++) {
          const wide = 0.42 + 0.58 * hood;
          leaf[i].scale.set(1, 1.25 - 0.25 * hood, i ? wide : 0.7 + 0.3 * hood);
        }
    },
  };
}
const e0 = new THREE.Euler(0, 0, 0, 'YXZ');

// ---------------------------------------------------------------- lizards and the crocodile

interface Sprawl {
  reach: number;
  lift: number;
  /** How far the back swings from side to side with each step. */
  swing: number;
  /** Runs on its hind legs once it is this fast (model units a second). */
  upright?: number;
  /** How wide the jaws go. */
  gape: number;
  eyes: number;
}

export const SPRAWL: Record<'lizard' | 'basilisk' | 'croc' | 'salamander', Sprawl> = {
  lizard: { reach: 0.95, lift: 0.22, swing: 0.2, gape: 0.6, eyes: 0.62 },
  basilisk: { reach: 1.1, lift: 0.34, swing: 0.14, upright: 3.2, gape: 0.7, eyes: 0.72 },
  croc: { reach: 0.95, lift: 0.22, swing: 0.13, gape: 0.95, eyes: 0.62 },
  salamander: { reach: 0.85, lift: 0.2, swing: 0.24, gape: 0.62, eyes: 0.7 },
};

/** Elbows out, belly low, the whole back swinging with every step and a long tail behind it. */
export function sprawler(bone: Bones, size: number, how: Sprawl): Moves {
  const [hips, spine, chest, neck, head, jaw] = ['hips', 'spine', 'chest', 'neck', 'head', 'jaw'].map(bone);
  const tail = [1, 2, 3, 4, 5, 6].map((i) => bone(`tail${i}`));
  const home = hips.position.clone();
  const chest0 = home.clone().add(spine.position).add(chest.position);
  const legs = (['L', 'R'] as const).flatMap((s, i) => [
    { limb: new Limb(bone(`thigh${s}`), bone(`shin${s}`), home, 0, 0, bone(`foot${s}`)), foot: bone(`foot${s}`), chain: [bone(`thigh${s}`), bone(`shin${s}`)], front: false, z: i ? 1 : -1, beat: i * 0.5 },
    { limb: new Limb(bone(`upper${s}`), bone(`lower${s}`), chest0, 0, 0, bone(`hand${s}`)), foot: bone(`hand${s}`), chain: [bone(`upper${s}`), bone(`lower${s}`)], front: true, z: i ? 1 : -1, beat: 0.5 - i * 0.5 + 0.04 },
  ]);
  const lid = lids(bone, how.eyes);
  const seed = Math.random() * 10;
  const lash = tail.map((_, i) => new Spring(0, 110 - i * 12, 10 - i * 0.8));
  const hit = new Spring(0, 200, 13);
  const land = new Spring(0, 200, 14);
  let phase = Math.random();
  let speed = 0;
  let dir = 0;
  let spin = 0;
  let yaw0: number | null = null;
  let crouch = 0;
  let lunge = 0;
  let rear = 0;
  let run = 0;
  let cock = 1;
  let wasUp = false;
  let dead = -1;
  const [target, at] = [new THREE.Vector3(), new THREE.Vector3()];
  const [q, qf] = [new THREE.Quaternion(), new THREE.Quaternion()];
  return {
    flinch: () => void (hit.v += 5),
    die: () => void (dead = 0),
    animate(s: State) {
      const dt = Math.max(1, s.dtMs);
      const t = s.time / 1000;
      const up = s.lift ?? 0;
      speed = follow(speed, s.speed / size, dt, 55);
      if (s.speed > 0.4) dir += turn(dir, s.dir ?? 0) * (1 - Math.exp(-dt / 60));
      const yaw = s.yaw ?? 0;
      spin = follow(spin, clamp(yaw0 === null ? 0 : (turn(yaw0, yaw) / dt) * 1000, -16, 16), dt, 50);
      yaw0 = yaw;
      if (dead >= 0) dead = Math.min(1, dead + dt / 420);
      const d = dead < 0 ? 0 : ease(dead);
      if (s.act === 'crouch' && crouch < 0.05) cock = Math.random() < 0.5 ? 1 : -1;
      crouch = follow(crouch, s.act === 'crouch' ? 1 : 0, dt, 80);
      lunge = follow(lunge, s.act === 'lunge' ? 1 : 0, dt, 45);
      rear = follow(rear, s.act === 'rear' ? 1 : 0, dt, 80);
      if (wasUp && up < 0.05) land.v -= 5;
      wasUp = up > 0.05;
      const sink = land.update(0, dt);
      const pace = speed + Math.abs(spin) * 0.5;
      const g = gait(pace, how.reach);
      phase += (pace * dt) / 1000 / g.cycle;
      const w = ease(pace, 0.1, 1.8) * (1 - d);
      run = follow(run, how.upright && speed > how.upright ? 1 : 0, dt, 110);
      const stand = Math.max(run, how.upright ? rear * 0.8 : 0);
      const h = hit.update(0, dt);
      const s1 = Math.sin(phase * 2 * Math.PI);
      const c2 = Math.cos(phase * 4 * Math.PI);
      const breathe = Math.sin(t * 2.2 + seed);
      const swing = how.swing * w * s1;

      hips.position.set(home.x + 0.12 * stand, Math.max(0.2, home.y + 0.025 * c2 * w + 0.010 * breathe - 0.14 * crouch * home.y + 0.10 * stand + sink * 0.5 - 0.10 * d), home.z);
      hips.rotation.set(d * Math.PI * 0.95 + h * 0.2, swing * 1.0 + clamp(spin * 0.02, -0.2, 0.2), 0.62 * stand + 0.10 * rear * (how.upright ? 0 : 1), 'YXZ');
      hips.updateMatrix();
      const bend = clamp(spin * 0.035, -0.35, 0.35) + 0.30 * crouch * cock;
      spine.rotation.set(0, -swing * 1.1 + bend, 0.04 * breathe * 0.4 + 0.12 * rear);
      chest.rotation.set(0, -swing * 0.9 + bend, 0.16 * rear);
      const look = Math.sin(t * 0.7 + seed) * 0.18 * (1 - w) * (1 - crouch) * (1 - lunge);
      neck.rotation.set(0, swing * 0.6 - bend * 0.8 + look, -0.40 * stand + 0.18 * rear + 0.06 * breathe * 0.4 - 0.08 * lunge);
      head.rotation.set(h * 0.4, swing * 0.5 - bend * 0.7 + look * 0.8, -0.25 * stand + 0.10 * lunge + 0.10 * rear - h * 0.3);
      const roar = rear * (0.75 + 0.25 * Math.sin(t * 30));
      jaw.rotation.z = -how.gape * Math.max(lunge, roar, 0.22 * crouch, clamp(Math.abs(h), 0, 0.5), 0.35 * d) - 0.05 * (0.5 + 0.5 * breathe);
      lid(Math.max(blink(s.time, seed) * 1.1, d * 1.1, -0.25 * (crouch + lunge + rear)));

      // The tail: a wave that runs down it, thrown out by every turn, drawn back before it is swung.
      tail.forEach((b, i) => {
        const wave = Math.sin(phase * 2 * Math.PI - i * 0.75 + 0.8) * (0.16 + 0.03 * i) * w + Math.sin(t * 1.6 - i * 0.7 + seed) * 0.07 * (1 - w);
        const sway = lash[i].update(wave - clamp(spin * 0.05, -0.55, 0.55) * (1 - 0.6 * lunge) - 0.34 * crouch * cock, dt);
        b.rotation.set(0, sway - (i ? 0 : swing), (i === 0 ? -0.62 * stand + 0.10 * lunge : 0.10 * stand) * 1.0 + 0.03 * Math.sin(t * 1.3 + i) + (i > 2 ? -0.03 : 0) * stand);
      });

      at.copy(spine.position).applyQuaternion(hips.quaternion).add(hips.position);
      q.copy(hips.quaternion).multiply(spine.quaternion);
      const chestAt = at.add(target.copy(chest.position).applyQuaternion(q)).clone();
      const chestQ = q.multiply(chest.quaternion).clone();
      for (const { limb, foot, chain, front, z, beat } of legs) {
        const { rest } = limb;
        const [from, fq] = front ? [chestAt, chestQ] : [hips.position, hips.quaternion];
        const st = step(phase + beat, g.stance, 1, how.lift * (1 + 0.8 * run));
        const vx = Math.cos(dir) * speed + spin * rest.z;
        const vz = -Math.sin(dir) * speed - spin * rest.x;
        const far = Math.min(how.reach, 1.2) * w;
        const v = Math.max(0.6, Math.hypot(vx, vz));
        target.set(rest.x + (vx / v) * st.along * far + 0.05 * lunge, rest.y + st.lift * w, rest.z + (vz / v) * st.along * far + z * 0.06 * crouch);
        let pitch = st.pitch * w * 0.8;
        if (front && stand > 0.01) {
          // Up on its hind legs its hands hang in front of it.
          q0.copy(rest).sub(chest0).add(q1.set(0.10, 0.16, -z * 0.14)).applyQuaternion(chestQ).add(chestAt);
          target.lerp(q0, stand);
          pitch -= 0.9 * stand;
        }
        if (up > 0.05) target.lerp(q0.set(rest.x * 1.1 - 0.15, 0.25, rest.z * 1.15), 0.9); // through the air, legs spread
        if (d > 0) target.lerp(q0.set(rest.x * 0.8, home.y + 0.55, -rest.z * 0.7), d);
        limb.reach(from, fq, target);
        qf.copy(fq).multiply(chain[0].quaternion).multiply(chain[1].quaternion).invert();
        foot.quaternion.copy(qf).multiply(q2.setFromEuler(e1.set(0, -z * 0.12, pitch)));
      }
    },
  };
}
const q0 = new THREE.Vector3();
const q1 = new THREE.Vector3();
const q2 = new THREE.Quaternion();
const e1 = new THREE.Euler();

// ---------------------------------------------------------------- the scorpion

/** A spider's legs under a pair of claws, and a tail that comes down over them. */
export function scorpion(bone: Bones, size: number): Moves {
  const walk = eightLegs(bone, size, EIGHT.scorpion, null);
  const tail = ['belly', 't1', 't2', 't3', 't4'].map(bone);
  const sting = bone('sting');
  const arms = (['L', 'R'] as const).map((s, i) => ({ palp: bone(`palp${s}`), claw: bone(`claw${s}`), finger: bone(`finger${s}`), side: i ? -1 : 1 }));
  const curl = new Spring(0, 260, 17);
  const wag = new Spring(0, 60, 6);
  const seed = Math.random() * 10;
  let guard = 1;
  let dead = -1;
  let d = 0;
  let yaw0: number | null = null;
  return {
    flinch: walk.flinch,
    die: () => {
      dead = 0;
      walk.die!();
    },
    animate(s: State) {
      walk.animate({ ...s, act: null });
      const t = s.time / 1000;
      const dt = Math.max(1, s.dtMs);
      if (dead >= 0) d = ease((dead = Math.min(1, dead + dt / 380)));
      const spin = yaw0 === null ? 0 : clamp((turn(yaw0, s.yaw ?? 0) / dt) * 1000, -6, 6);
      yaw0 = s.yaw ?? 0;
      const cocked = s.act === 'rear';
      const down = s.act === 'lunge';
      guard = follow(guard, down ? 0 : 1, dt, 80);
      // Cocked, the tail trembles; let go, it is on the ground in front before you know it.
      const c = curl.update(down ? -0.36 : cocked ? 0.13 + 0.02 * Math.sin(t * 45) : 0.015 * Math.sin(t * 2 + seed), dt) * (1 - d) + 0.32 * d;
      const w = wag.update(-spin * 0.07 + 0.05 * Math.sin(t * 1.7 + seed), dt);
      tail.forEach((b, i) => b.rotation.set(0, w * (i ? 0.5 : 1), c * (i ? 1 : 0.8) + (down ? 0.03 * Math.sin(t * 24) : 0)));
      sting.rotation.set(0, 0, c * 0.6 + (cocked ? 0.25 : 0));
      for (const { palp, claw, finger, side } of arms) {
        const idle = Math.sin(t * 2.4 + seed + side);
        palp.rotation.set(0, side * (-0.10 * guard + 0.30 * (1 - guard) + 0.05 * idle), 0.16 * guard + 0.04 * idle - 0.18 * (1 - guard) + (cocked ? 0.16 : 0));
        claw.rotation.set(0, side * (-0.24 * guard + 0.25 * (1 - guard)), 0.04 * idle);
        const snap = Math.max(0, Math.sin(t * 2.1 + seed + side * 1.2) - 0.55) * 1.4;
        finger.rotation.set(0, -side * (0.10 + 0.35 * snap + (cocked ? 0.35 : 0)), 0);
      }
    },
  };
}

// ---------------------------------------------------------------- the leech

/** Stretches out, plants its mouth, humps its back and pulls the rest after it. */
export function leech(bone: Bones, size: number): Moves {
  const [mid, fore1, fore2, hind1, hind2] = ['mid', 'fore1', 'fore2', 'hind1', 'hind2'].map(bone);
  const y0 = mid.position.y;
  const seed = Math.random() * 10;
  const hit = new Spring(0, 200, 12);
  let hump = 0;
  let hold = 0;
  let speed = 0;
  let dead = -1;
  return {
    flinch: () => void (hit.v += 6),
    die: () => void (dead = 0),
    animate(s: State) {
      const dt = Math.max(1, s.dtMs);
      const t = s.time / 1000;
      if (dead >= 0) dead = Math.min(1, dead + dt / 340);
      const d = dead < 0 ? 0 : ease(dead);
      const h = hit.update(0, dt);
      speed = follow(speed, s.speed / size, dt, 40);
      const grip = s.pose.endsWith('gripping');
      hold = follow(hold, grip ? 1 : 0, dt, 60);
      // It rushes forward stretched out; between rushes its back comes up.
      hump = follow(hump, grip ? 0.3 : clamp(1 - speed / 1.6), dt, 55);
      const k = hump * (1 - d) * (1 - hold);
      const suck = hold * Math.sin(t * 13 + seed);
      mid.position.y = y0 + 0.34 * k + 0.55 * hold + 0.10 * d;
      mid.rotation.set(d * 2.9 + h * 0.3, 0.12 * Math.sin(t * 2 + seed) * (1 - hold), 0.15 * hold);
      fore1.rotation.set(0, 0.10 * Math.sin(t * 2.3 + seed), -0.62 * k + 0.10 * suck);
      fore2.rotation.set(0, 0.14 * Math.sin(t * 2.7 + seed + 1), 0.10 * k + 0.35 * (1 - k) * (1 - hold) * (0.5 + 0.5 * Math.sin(t * 5 + seed)) - 0.15 * hold);
      hind1.rotation.set(0, 0.10 * Math.sin(t * 2 + seed + 2), 0.62 * k + 0.35 * hold);
      hind2.rotation.set(0, 0.16 * Math.sin(t * 2.6 + seed + 3) + 0.5 * hold * Math.sin(t * 7 + seed), -0.12 * k + 0.45 * hold);
      const fat = 1 + 0.10 * suck + 0.08 * h;
      hind1.scale.set(1, fat, fat);
    },
  };
}

// ---------------------------------------------------------------- under the ground

/** What gives away someone moving under the sand, or the mud. */
export function mound(color: number, length: number, wet = false): THREE.Mesh {
  const g = new THREE.SphereGeometry(1, 30, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const [px, py, pz] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 1 + 0.10 * Math.sin(px * 7 + pz * 3) + 0.07 * Math.sin(pz * 11 - px * 5);
    p.setXYZ(i, (px > 0 ? px * 0.75 : px * 1.35) * length * k, py ** 1.3 * 0.62 * k, pz * (px > 0 ? 1 : 1 + px * 0.45) * 0.85 * k);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: wet ? 0.28 : 0.95 }));
  m.castShadow = m.receiveShadow = true;
  return m;
}
