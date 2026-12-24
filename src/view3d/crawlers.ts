import * as THREE from 'three';
import type { CharacterRig } from './characters';
import { clamp, ease, follow, gait, Limb, Spring, step, turn } from './motion';

/** How the ones with too many legs move (tools/art/crawlers.py). Same bones-at-rest rules as in rigged.ts. */

type State = Parameters<CharacterRig['animate']>[0];
type Moves = Pick<CharacterRig, 'animate' | 'flinch' | 'die'>;
type Bones = (name: string) => THREE.Object3D;

interface Eight {
  /** How far one full cycle of steps carries it, and how high its feet go. */
  reach: number;
  lift: number;
  /** The height it carries its body at, against how the model stands. */
  low: number;
  /** Restless: how much it twitches when it stands. */
  nerves: number;
  /** Pairs of legs, if not four. */
  pairs?: number;
}

export const EIGHT: Record<'spider' | 'skitter' | 'scorpion' | 'beetle' | 'crab', Eight> = {
  spider: { reach: 1.5, lift: 0.42, low: 0.05, nerves: 0.6 },
  skitter: { reach: 0.8, lift: 0.3, low: 0, nerves: 1.4 },
  scorpion: { reach: 1.1, lift: 0.3, low: 0, nerves: 0.5 },
  beetle: { reach: 1.0, lift: 0.26, low: 0, nerves: 0.4, pairs: 3 },
  crab: { reach: 1.15, lift: 0.3, low: 0, nerves: 0.4, pairs: 3 },
};

/** Spiders: eight legs in two sets of four, fangs, feelers and a heavy behind. */
export function eightLegs(bone: Bones, size: number, how: Eight, thread: THREE.Object3D | null): Moves {
  const body = bone('body');
  const belly = bone('belly');
  const home = body.position.clone();
  const legs = (['L', 'R'] as const).flatMap((s, side) =>
    [0, 1, 2, 3].slice(0, how.pairs ?? 4).map((i) => ({ limb: new Limb(bone(`thigh${s}${i}`), bone(`shin${s}${i}`), home, 0.02), i, z: side ? 1 : -1, beat: ((i + side) % 2) * 0.5 + i * 0.04 })),
  );
  const [fangL, fangR, palpL, palpR] = ['fangL', 'fangR', 'palpL', 'palpR'].map(bone);
  const seed = Math.random() * 10;
  const sway = new Spring(0, 70, 7);
  const bob = new Spring(0, 90, 8);
  const drop = new Spring(0, 190, 13);
  const hit = new Spring(0, 200, 13);
  let phase = Math.random();
  let speed = 0;
  let dir = 0;
  let spin = 0;
  let lastYaw: number | null = null;
  let crouch = 0;
  let rear = 0;
  let air = 0;
  let tip = 0;
  let over = 0;
  let wasUp = false;
  let dead = -1;
  const target = new THREE.Vector3();
  const q = new THREE.Quaternion();
  return {
    flinch: () => void (hit.v += 5),
    die: () => void (dead = 0),
    animate(s: State) {
      const dt = Math.max(1, s.dtMs);
      const t = s.time / 1000;
      const up = s.lift ?? 0;
      speed = follow(speed, up > 0.05 ? 0 : s.speed / size, dt, 50);
      if (s.speed > 0.4) dir += turn(dir, s.dir ?? 0) * (1 - Math.exp(-dt / 60));
      const yaw = s.yaw ?? 0;
      spin = follow(spin, clamp(lastYaw === null ? 0 : (turn(lastYaw, yaw) / dt) * 1000, -9, 9), dt, 60);
      lastYaw = yaw;
      if (dead >= 0) dead = Math.min(1, dead + dt / 380);
      over = follow(over, s.pose.endsWith('flipped') ? 1 : 0, dt, 80);
      const d = Math.max(over, dead < 0 ? 0 : ease(dead));
      // It steps when it turns on the spot, too: every foot follows the ground beneath it.
      const pace = speed + Math.abs(spin) * 1.1;
      const g = gait(pace, how.reach);
      phase += (pace * dt) / 1000 / g.cycle;
      const w = ease(pace, 0.1, 2) * (1 - d);
      crouch = follow(crouch, s.act === 'crouch' ? 1 : 0, dt, 80);
      rear = follow(rear, s.act === 'rear' && up < 0.05 ? 1 : 0, dt, 70);
      air = follow(air, up > 0.05 ? 1 : 0, dt, 40);
      tip = follow(tip, s.pose.endsWith('open') ? 1 : 0, dt, 90); // head down, behind up
      if (wasUp && up <= 0.05) drop.v -= 6; // lands on springy legs
      wasUp = up > 0.05;
      const sink = drop.update(0, dt);
      const h = hit.update(0, dt);
      const breathe = Math.sin(t * 2.4 + seed);
      const twitch = Math.max(0, Math.sin(t * 2.1 + seed * 3) - 0.9) * 8 * how.nerves * (1 - w);

      body.position.set(home.x, Math.max(0.18, home.y - how.low + Math.sin(phase * 4 * Math.PI) * 0.03 * w + breathe * 0.012 - 0.26 * crouch + 0.12 * rear + 0.06 * tip + sink * 0.8 - 0.18 * d), home.z);
      body.rotation.set(d * Math.PI * 0.92 + Math.sin(phase * 2 * Math.PI) * 0.03 * w, 0, 0.50 * rear - 0.30 * tip - 0.08 * crouch + 0.10 * air + h * 0.5 - 0.05 * w * Math.cos(dir));
      body.updateMatrix();
      q.copy(body.quaternion);
      belly.rotation.set(0, sway.update(clamp(-spin * 0.09, -0.5, 0.5), dt), bob.update(-0.35 * rear - 0.22 * tip + 0.18 * crouch + 0.05 * breathe + 0.25 * air, dt));
      const bite = rear * (0.7 + 0.3 * Math.sin(t * 40));
      fangL.rotation.set(-0.35 * bite, 0, 0.7 * bite);
      fangR.rotation.set(0.35 * bite, 0, 0.7 * bite);
      palpL.rotation.set(0, 0.15 * Math.sin(t * 5 + seed), 0.2 * Math.sin(t * 7 + seed) + 0.6 * rear);
      palpR.rotation.set(0, 0.15 * Math.sin(t * 5.6 + seed + 2), 0.2 * Math.sin(t * 6.3 + seed) + 0.6 * rear);

      for (const { limb, i, z, beat } of legs) {
        const { rest } = limb;
        const st = step(phase + beat, g.stance, 1, how.lift);
        // Where the ground goes under this foot: ahead with the body, and round with its turning.
        const vx = Math.cos(dir) * speed + spin * rest.z;
        const vz = -Math.sin(dir) * speed - spin * rest.x;
        const far = Math.min(how.reach, 1.1) * w;
        const v = Math.max(0.6, Math.hypot(vx, vz));
        target.set(rest.x + (vx / v) * st.along * far, rest.y + st.lift * w, rest.z + (vz / v) * st.along * far);
        target.y += i === 0 ? twitch * 0.3 * (z > 0 ? 1 : 0.4) : 0;
        if (crouch > 0.01) target.lerp(q0.set(rest.x * 0.86, rest.y, rest.z * 0.86), crouch);
        if (rear > 0.01 && i < 2) {
          // Front legs up, as wide as they go: a threat, and a warning.
          const wave = Math.sin(t * 11 + z + i) * 0.10;
          target.lerp(q0.set(rest.x * (i ? 1 : 1.05) + 0.1, (i ? 0.9 : 2.1) + wave, rest.z * (i ? 1.05 : 0.9)), rear);
        }
        if (air > 0.01) target.lerp(q0.set(rest.x * 1.05, (up < 1.5 ? 0.35 : 1.1) + 0.12 * Math.sin(t * 9 + i * 2 + z), rest.z * 1.02), air);
        if (d > 0) {
          // On its back, legs folding over it.
          const curl = 1 - 0.62 * d;
          const kick = dead < 0 ? 0.3 : 0; // or, still alive, kicking to get up
          target.lerp(q0.set(home.x + (rest.x - home.x) * curl + kick * Math.sin(t * 13 + i * 2.1 + z), 1.05 + 0.1 * Math.sin(i * 2 + z) + kick * Math.cos(t * 15 + i * 1.7 + z), -rest.z * curl), d);
        }
        limb.reach(body.position, q, target);
      }
      if (thread) {
        thread.visible = up > 0.6;
        thread.position.y = body.position.y + 0.2;
      }
    },
  };
}
const q0 = new THREE.Vector3();

/** Six legs, and two hard cases on its back that spring open when it means to fire. */
export function beetle(bone: Bones, size: number): Moves {
  const walk = eightLegs(bone, size, EIGHT.beetle, null);
  const [wingL, wingR] = [bone('wingL'), bone('wingR')];
  const lift = new Spring(0, 260, 15);
  const seed = Math.random() * 10;
  let dead = false;
  return {
    flinch: () => {
      walk.flinch!();
      lift.v += 3;
    },
    die: () => {
      dead = true;
      walk.die!();
    },
    animate(s: State) {
      const open = s.pose.endsWith('open');
      walk.animate({ ...s, act: null });
      const k = Math.max(0, lift.update(dead ? 0.55 : open ? 1 : 0, Math.max(1, s.dtMs))) + (open ? 0.03 * Math.sin(s.time / 14 + seed) : 0);
      wingL.rotation.set(-0.25 * k, -0.62 * k, -0.80 * k);
      wingR.rotation.set(0.25 * k, 0.62 * k, -0.80 * k);
    },
  };
}

/** The centipede's pieces, one of which shows: the head, one from the middle, or the tail. `pose` says which. */
export function centipede(bone: Bones, size: number, meshes: Record<'head' | 'segment' | 'hindmost', THREE.Object3D[]>): Moves {
  const [head, seg, tail] = ['head', 'seg', 'tail'].map(bone);
  // The model keeps the pieces apart, one far below the other.
  seg.position.y = tail.position.y = 0;
  const pairs = (names: string[]) => names.map((n) => [bone(`${n}L`), bone(`${n}R`)] as const);
  const PIECE = {
    centipede: { root: head, show: 'head', legs: pairs(['h']) },
    'centipede-seg': { root: seg, show: 'segment', legs: pairs(['a', 'b']) },
    'centipede-tail': { root: tail, show: 'hindmost', legs: pairs(['c']) },
  } as const;
  const [clawL, clawR, feelL, feelR, tipL, tipR, forkL, forkR] = ['clawL', 'clawR', 'feelL', 'feelR', 'tipL', 'tipR', 'forkL', 'forkR'].map(bone);
  const hit = new Spring(0, 200, 13);
  const whip = new Spring(0, 50, 6);
  const seed = Math.random() * 10;
  let phase = 0;
  let speed = 0;
  let rear = 0;
  let snap = 0;
  let dead = -1;
  let shown = '';
  return {
    flinch: () => void (hit.v += 6),
    die: () => void (dead = 0),
    animate(s: State) {
      const dt = Math.max(1, s.dtMs);
      const t = s.time / 1000;
      const pose = (s.pose in PIECE ? s.pose : 'centipede') as keyof typeof PIECE;
      const { root, show, legs } = PIECE[pose];
      if (shown !== show) for (const [k, list] of Object.entries(meshes)) for (const m of list) m.visible = k === show;
      shown = show;
      speed = follow(speed, s.speed / size, dt, 60);
      phase += (speed * dt) / 1000 / 0.9;
      const w = ease(speed, 0.1, 2.5);
      if (dead >= 0) dead = Math.min(1, dead + dt / 380);
      const d = dead < 0 ? 0 : ease(dead);
      rear = follow(rear, s.act === 'rear' ? 1 : 0, dt, 80);
      snap = follow(snap, s.act === 'lunge' ? 1 : 0, dt, 45);
      const h = hit.update(0, dt);
      const link = s.link ?? 0;
      // A ripple runs from head to tail, through the back and through the legs.
      const ripple = (at: number) => phase * 2 * Math.PI - (link + at) * 1.15;
      root.position.y = 0.05 * w * Math.sin(ripple(0)) + 0.16 * rear + 0.12 * d * 0 + 0.55 * d;
      root.rotation.set(0.06 * w * Math.sin(ripple(0.4)) + h * 0.3 + d * Math.PI * 0.95, 0, 0.42 * rear - 0.10 * snap + 0.04 * w * Math.cos(ripple(0)));
      legs.forEach(([l, r], i) => {
        for (const [leg, side] of [[l, 1], [r, -1]] as const) {
          const a = ripple(i * 0.5) + (side > 0 ? 0 : Math.PI);
          const idle = (1 - w) * 0.07 * Math.sin(t * 3 + i * 2 + link + side + seed);
          // rotation.x lifts the foot of the right side one way, of the left the other.
          leg.rotation.set(-side * (Math.max(0, Math.cos(a)) * 0.38 * w - 0.5 * d), side * (Math.sin(a) * 0.42 * w + idle), 0);
        }
      });
      const gape = 0.55 * rear + snap * (0.35 + 0.35 * Math.sin(t * 38)) + 0.05 * Math.sin(t * 2.3 + seed);
      clawL.rotation.set(0, gape, 0);
      clawR.rotation.set(0, -gape, 0);
      const back = 0.9 * rear + 0.5 * snap;
      feelL.rotation.set(0, 0.22 * Math.sin(t * 3.1 + seed) + 0.5 * back, 0.18 * Math.sin(t * 4.3 + seed) + 0.5 * back);
      feelR.rotation.set(0, -0.22 * Math.sin(t * 3.4 + seed + 1) - 0.5 * back, 0.18 * Math.sin(t * 3.9 + seed) + 0.5 * back);
      tipL.rotation.set(0, 0.2 * Math.sin(t * 5 + seed), 0.25 * Math.sin(t * 6 + seed));
      tipR.rotation.set(0, 0.2 * Math.sin(t * 5.5 + seed), 0.25 * Math.sin(t * 5.2 + seed + 2));
      const lash = whip.update(0.16 * Math.sin(ripple(0)) * (0.4 + w), dt);
      forkL.rotation.set(0, lash, 0.08 * Math.sin(t * 2 + seed));
      forkR.rotation.set(0, lash, 0.08 * Math.sin(t * 2.4 + seed));
    },
  };
}
