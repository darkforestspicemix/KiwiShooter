import * as THREE from 'three';
import type { CharacterRig } from './characters';
import { EIGHT, eightLegs } from './crawlers';
import { clamp, ease, follow, Spring, turn } from './motion';

/** How those from the sea and the air move (tools/art/sea.py, the wasp in crawlers.py). Same bones-at-rest rules as in rigged.ts. */

type State = Parameters<CharacterRig['animate']>[0];
type Moves = Pick<CharacterRig, 'animate' | 'flinch' | 'die'>;
type Bones = (name: string) => THREE.Object3D;
const UP = new THREE.Vector3(0, 1, 0);

/** Its way of going and how fast it turns, smoothed, in its own frame (model units, per second). */
class Drift {
  speed = 0;
  dir = 0;
  spin = 0;
  private yaw: number | null = null;
  update(s: State, size: number, dt: number): void {
    this.speed = follow(this.speed, s.speed / size, dt, 70);
    if (s.speed > 0.4) this.dir += turn(this.dir, s.dir ?? 0) * (1 - Math.exp(-dt / 70));
    const yaw = s.yaw ?? 0;
    this.spin = follow(this.spin, this.yaw === null ? 0 : clamp((turn(this.yaw, yaw) / dt) * 1000, -8, 8), dt, 70);
    this.yaw = yaw;
  }
}

/** The crab: a spider's walk on three pairs of legs, two claws, and eyes on stalks that look about on their own. */
export function crab(bone: Bones, size: number): Moves {
  const walk = eightLegs(bone, size, EIGHT.crab, null);
  const arms = (['L', 'R'] as const).map((s, i) => ({ arm: bone(`arm${s}`), claw: bone(`claw${s}`), finger: bone(`finger${s}`), stalk: bone(`stalk${s}`), side: i ? -1 : 1 }));
  const seed = Math.random() * 10;
  let up = 0;
  let shut = 0;
  let over = 0;
  let dead = false;
  return {
    flinch: walk.flinch,
    die: () => {
      dead = true;
      walk.die!();
    },
    animate(s: State) {
      walk.animate({ ...s, act: s.act === 'rear' ? null : s.act });
      const t = s.time / 1000;
      const dt = Math.max(1, s.dtMs);
      up = follow(up, s.act === 'rear' || s.act === 'crouch' ? 1 : 0, dt, 70);
      shut = follow(shut, s.act === 'lunge' ? 1 : 0, dt, 45);
      over = follow(over, dead || s.pose.endsWith('flipped') ? 1 : 0, dt, 90);
      for (const { arm, claw, finger, stalk, side } of arms) {
        const idle = Math.sin(t * 2.2 + seed + side);
        const flail = over * (dead ? 0 : 0.35) * Math.sin(t * 11 + side * 1.4);
        // Raised and spread when it means it; both swung in to the middle when it grabs.
        arm.rotation.set(0, side * (0.10 * idle + 0.22 * up - 0.30 * shut + 0.25 * over), 0.10 + 0.07 * idle + 0.62 * up - 0.12 * shut + flail);
        claw.rotation.set(0, side * (0.14 + 0.16 * up - 0.55 * shut) + flail * 0.6, 0.06 * idle + 0.22 * up);
        const snap = Math.max(0, Math.sin(t * 2.6 + seed + side * 1.3) - 0.5) * 1.1 + up * (0.5 + 0.3 * Math.sin(t * 26 + side)) + 0.5 * over;
        finger.rotation.set(0, -side * (0.14 + 0.42 * snap) * (1 - shut), 0);
        stalk.rotation.set(side * (0.10 + 0.12 * Math.sin(t * 1.3 + seed + side * 2)) + over * 0.2 * Math.sin(t * 8 + side), 0.25 * Math.sin(t * 0.9 + seed + side), -0.10 * up + 0.10 * Math.sin(t * 1.7 + side) - 0.35 * shut);
      }
    },
  };
}

/** Eight arms with a will of their own. A wave runs out along each; when it bolts, they all stream behind it. */
export function octopus(bone: Bones, size: number): Moves {
  const [body, mantle, siphon] = ['body', 'mantle', 'siphon'].map(bone);
  const home = body.position.clone();
  const arms = Array.from({ length: 8 }, (_, i) => {
    const a = ((i + 0.5) * Math.PI) / 4;
    return { a, across: new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)).cross(UP), bones: [0, 1, 2, 3].map((j) => bone(`a${i}_${j}`)), front: i === 0 || i === 7 };
  });
  const go = new Drift();
  const hit = new Spring(0, 200, 12);
  const wobble = new Spring(0, 110, 7);
  const nod = new Spring(0, 90, 7);
  const seed = Math.random() * 10;
  let phase = 0;
  let jet = 0;
  let rear = 0;
  let flat = 0;
  let dead = -1;
  const qy = new THREE.Quaternion();
  return {
    flinch: () => {
      hit.v += 6;
      wobble.v += 5;
    },
    die: () => void (dead = 0),
    animate(s: State) {
      const dt = Math.max(1, s.dtMs);
      const t = s.time / 1000;
      go.update(s, size, dt);
      if (dead >= 0) dead = Math.min(1, dead + dt / 420);
      const d = dead < 0 ? 0 : ease(dead);
      jet = follow(jet, s.pose.endsWith('jetting') ? 1 : 0, dt, 55);
      rear = follow(rear, s.act === 'rear' ? 1 : 0, dt, 80);
      flat = follow(flat, s.act === 'crouch' ? 1 : 0, dt, 90);
      const w = ease(go.speed, 0.1, 2) * (1 - jet) * (1 - d);
      phase += (go.speed * dt) / 1000 / 1.7 + dt / 6000;
      const h = hit.update(0, dt);
      const beat = Math.sin(phase * 4 * Math.PI);
      const breathe = Math.sin(t * 2.2 + seed);
      const back = Math.cos(go.dir);
      const wide = wobble.update(0.05 * breathe + 0.07 * beat * w + 0.22 * rear - 0.20 * jet - 0.18 * flat, dt);
      body.position.set(home.x, home.y + 0.03 * breathe + 0.05 * beat * w + 0.18 * rear + 0.35 * jet - 0.16 * flat - 0.30 * d, home.z);
      body.rotation.set(-Math.sin(go.dir) * 0.14 * w + d * 0.5, 0, -0.10 * back * w + 0.16 * rear + 0.55 * jet * -back + h * 0.35);
      const lean = nod.update(-0.16 * back * w - 0.30 * rear + 0.30 * jet + 0.05 * breathe, dt);
      mantle.rotation.set(0.05 * Math.sin(t * 1.4 + seed) + d * 0.5, clamp(-go.spin * 0.05, -0.3, 0.3), lean + 0.35 * d);
      mantle.scale.set(1 - wide * 0.4, 1 + wide * (jet > 0.5 ? -1 : 0.8), 1 + wide * 0.8);
      siphon.rotation.y = -0.6 * jet;
      arms.forEach(({ a, across, bones, front }, i) => {
        const along = Math.cos(turn(go.dir, a)); // 1: the arm that leads, -1: the last
        bones.forEach((b, j) => {
          const run = Math.sin(phase * 2 * Math.PI * (i % 2 ? 1 : 1.13) - j * 0.95 + i * 2.4);
          let lift = 0.10 * Math.sin(t * 1.6 - j * 0.9 + i * 1.7 + seed) + w * run * (j ? 0.34 : 0.22) + (j === 0 ? 0.04 : 0);
          let side = 0.20 * Math.sin(t * 1.2 - j * 0.8 + i * 2.1 + seed) * (0.4 + j * 0.35) + w * 0.12 * Math.cos(phase * 2 * Math.PI + i);
          if (jet > 0.01) {
            // Bundled up behind it.
            const behind = clamp(turn(a, go.dir + Math.PI), -1.9, 1.9);
            side += ((j === 0 ? behind * 0.85 : -0.02 * behind) + 0.12 * Math.sin(t * 17 - j + i) - side) * jet;
            lift += ((j === 0 ? 0.10 : -0.03) - lift) * jet;
          }
          if (rear > 0.01 && (front || i === 1)) lift += ((j === 0 ? 0.95 : 0.38) + 0.10 * Math.sin(t * 9 + i + j) - lift) * rear;
          lift += (-0.05 - lift) * flat * 0.8 - 0.15 * w * along * (j === 0 ? 1 : 0) * 0.3;
          if (d) lift += ((j ? 0.5 + 0.1 * (i % 3) : -0.1) - lift) * d;
          b.quaternion.setFromAxisAngle(across, lift).multiply(qy.setFromAxisAngle(UP, side));
        });
      });
    },
  };
}

/** Opens slowly, closes with a push, and trails its threads. Lit, it beats fast and everything about it stings. */
export function jellyfish(bone: Bones, size: number): Moves {
  const [bell, rim, core] = ['bell', 'rim', 'core'].map(bone);
  const frills = [0, 1, 2, 3].map((i) => [bone(`o${i}`), bone(`p${i}`)]);
  const threads = Array.from({ length: 8 }, (_, i) => ({ a: ((i + 0.5) * Math.PI) / 4, bones: [0, 1, 2].map((j) => bone(`t${i}_${j}`)) }));
  const go = new Drift();
  const hit = new Spring(0, 160, 9);
  const seed = Math.random() * 10;
  let phase = Math.random();
  let lit = 0;
  let trailX = 0;
  let trailZ = 0;
  let dead = -1;
  return {
    flinch: () => void (hit.v += 6),
    die: () => void (dead = 0),
    animate(s: State) {
      const dt = Math.max(1, s.dtMs);
      const t = s.time / 1000;
      go.update(s, size, dt);
      lit = follow(lit, s.pose.endsWith('lit') ? 1 : 0, dt, 90);
      if (dead >= 0) dead = Math.min(1, dead + dt / 460);
      const d = dead < 0 ? 0 : ease(dead);
      phase = (phase + dt / (1300 - 850 * lit)) % 1;
      // Quick to close, slow to open.
      const shut = (phase < 0.3 ? ease(phase, 0, 0.3) : 1 - ease(phase, 0.3, 1)) * (1 - d);
      const h = hit.update(0, dt);
      const push = Math.sin((phase - 0.15) * 2 * Math.PI);
      const [mx, mz] = [Math.cos(go.dir) * go.speed, -Math.sin(go.dir) * go.speed];
      trailX = follow(trailX, clamp(mx * 0.22, -0.7, 0.7), dt, 160);
      trailZ = follow(trailZ, clamp(mz * 0.22, -0.7, 0.7), dt, 160);
      const wide = d * 0.35;
      bell.position.set(0, 1.42 + 0.10 * push * (1 - d) + 0.06 * Math.sin(t * 1.1 + seed) - 1.10 * d, 0);
      bell.rotation.set(trailZ * 0.5 + 0.06 * Math.sin(t * 1.3 + seed) + h * 0.3, 0, -trailX * 0.5 + 0.05 * Math.sin(t * 1.6 + seed) + h * 0.3 + 0.25 * d);
      bell.scale.set(1 - 0.10 * shut + 0.05 * lit + wide, 1 + 0.16 * shut - 0.5 * d, 1 - 0.10 * shut + 0.05 * lit + wide);
      rim.scale.set(1.10 - 0.36 * shut, 1 - 0.15 * shut, 1.10 - 0.36 * shut);
      core.rotation.set(0.10 * Math.sin(t * 1.5 + seed), 0.3 * Math.sin(t * 0.7), 0.10 * Math.cos(t * 1.3 + seed));
      const lag = (k: number) => Math.sin((phase - k * 0.17) * 2 * Math.PI);
      frills.forEach(([o, p], i) => {
        o.rotation.set(-trailZ * 0.5 + 0.12 * Math.sin(t * 2 + i * 1.6 + seed), 0, trailX * 0.5 + 0.12 * Math.cos(t * 1.8 + i * 1.6 + seed) + d * (i - 1.5) * 0.7);
        p.rotation.set(-trailZ * 0.4 + 0.18 * Math.sin(t * 2 + i * 1.6 + seed - 0.9), 0, trailX * 0.4 + 0.18 * Math.cos(t * 1.8 + i + seed - 0.9));
      });
      threads.forEach(({ a, bones }, i) => {
        const [cx, cz] = [Math.cos(a), -Math.sin(a)];
        bones.forEach((b, j) => {
          // Out and in with the bell, a beat late; and swept back by the way it goes.
          const out = 0.16 * lag(j + 1) + 0.12 * lit + 0.07 * Math.sin(t * 2.3 + i * 1.9 - j) + (j ? 0.1 : 1.25) * d;
          b.rotation.set(-(cz * out) - trailZ * 0.35, 0, cx * out + trailX * 0.35);
        });
      });
    },
  };
}

/** Hangs in the air on wings too fast to see, feet trailing. Its sting swings forward before it uses it. */
export function wasp(bone: Bones, size: number): Moves {
  const [body, head, belly, b1, b2, sting] = ['body', 'head', 'belly', 'b1', 'b2', 'sting'].map(bone);
  const wings = [bone('wingL'), bone('wingR')];
  const feel = [bone('palpL'), bone('palpR')];
  const jaws = [bone('fangL'), bone('fangR')];
  const legs = (['L', 'R'] as const).flatMap((s, k) => [0, 1, 2].map((i) => ({ leg: bone(`leg${s}${i}`), foot: bone(`foot${s}${i}`), i, side: k ? -1 : 1 })));
  const home = body.position.clone();
  const go = new Drift();
  const hit = new Spring(0, 200, 11);
  const curl = new Spring(0, 170, 12);
  const dangle = new Spring(0, 60, 6);
  const seed = Math.random() * 10;
  let aim = 0;
  let dive = 0;
  let dead = -1;
  return {
    flinch: () => void (hit.v += 7),
    die: () => void (dead = 0),
    animate(s: State) {
      const dt = Math.max(1, s.dtMs);
      const t = s.time / 1000;
      go.update(s, size, dt);
      if (dead >= 0) dead = Math.min(1, dead + dt / 420);
      const d = dead < 0 ? 0 : ease(dead);
      aim = follow(aim, s.act === 'crouch' ? 1 : 0, dt, 70);
      dive = follow(dive, s.act === 'lunge' ? 1 : 0, dt, 45);
      const ahead = Math.cos(go.dir) * clamp(go.speed / 5);
      const aside = Math.sin(go.dir) * clamp(go.speed / 5);
      const h = hit.update(0, dt);
      body.position.set(home.x, home.y + (0.50 + 0.10 * Math.sin(t * 3.4 + seed) + 0.25 * aim - 0.35 * dive) * (1 - d) - 0.72 * d, home.z + 0.07 * Math.sin(t * 2.3 + seed) * (1 - d));
      body.rotation.set(-aside * 0.40 + h * 0.4 + d * 2.7, 0, -0.26 * ahead + 0.30 * aim + 0.55 * dive + 0.05 * Math.sin(t * 2.7 + seed) + h * 0.3, 'YXZ');
      head.rotation.set(0.10 * Math.sin(t * 1.9 + seed), 0.14 * Math.sin(t * 1.3 + seed), 0.20 * ahead - 0.28 * aim - 0.45 * dive);
      const c = curl.update(0.10 * Math.sin(t * 2.2 + seed) - 0.20 * ahead + 0.38 * aim + 0.62 * dive, dt) + 0.4 * d;
      belly.rotation.set(0, clamp(-go.spin * 0.05, -0.3, 0.3), c * 0.9);
      b1.rotation.z = c * 0.9;
      b2.rotation.z = c * 0.7;
      sting.rotation.z = c * 0.4;
      sting.scale.y = 0.7 + 0.5 * aim + 0.7 * dive;
      const beat = Math.sin(t * 171 + seed) * (1 - d);
      wings.forEach((w, i) => {
        const side = i ? -1 : 1;
        w.rotation.set(-side * (0.18 + 0.62 * beat) * (1 - d) + side * 0.25 * d, side * (0.10 * Math.cos(t * 171) - 0.15 * dive + 0.7 * d), 0);
      });
      const swing = dangle.update(-0.45 * ahead, dt);
      for (const { leg, foot, i, side } of legs) {
        const idle = 0.09 * Math.sin(t * 5 + i * 1.9 + side + seed);
        leg.rotation.set(side * (-0.15 * aim + 0.6 * d) + idle * 0.6, 0, swing + idle + 0.35 * dive * (i === 2 ? -1 : 1));
        foot.rotation.set(side * 0.5 * d, 0, swing * 0.7 + idle * 1.4 - 0.4 * dive);
      }
      feel.forEach((f, i) => f.rotation.set(0, (i ? -1 : 1) * 0.12 * Math.sin(t * 6 + i * 2 + seed), 0.20 * Math.sin(t * 5.2 + i * 1.7 + seed) - 0.3 * dive));
      jaws.forEach((f, i) => (f.rotation.y = (i ? -1 : 1) * (0.12 + 0.18 * Math.sin(t * 9 + seed) + 0.25 * (aim + dive))));
    },
  };
}
