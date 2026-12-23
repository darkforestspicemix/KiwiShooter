import * as THREE from 'three';

/** The maths of moving a skeleton: where feet go, how a leg bends to reach, and what swings behind. */

const frac = (v: number) => v - Math.floor(v);
export const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
export const ease = (v: number, a = 0, b = 1): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Moves `from` toward `to` at a rate that doesn't depend on the frame rate. `ms`: time to cover about 63%. */
export const follow = (from: number, to: number, dtMs: number, ms: number): number => to + (from - to) * Math.exp(-dtMs / ms);
/** The shortest way round from one angle to another. */
export const turn = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export interface Step {
  /** Along the way the body moves, from its resting place. */
  along: number;
  lift: number;
  /** Heel up (negative) or toes up (positive), radians. */
  pitch: number;
}

/**
 * Where a foot is during its cycle. While it carries weight (`stance`, a share of the cycle) it moves back exactly
 * as fast as the body moves forward, so it stands still on the ground; then it swings forward through the air.
 */
export function step(phase: number, stance: number, travel: number, lift: number): Step {
  const p = frac(phase);
  if (p < stance) {
    const s = p / stance;
    return { along: travel * (0.5 - s), lift: 0, pitch: -0.55 * ease(s, 0.65, 1) };
  }
  const s = (p - stance) / (1 - stance);
  return { along: travel * (ease(s) - 0.5), lift: lift * Math.sin(Math.PI * s), pitch: -0.55 * (1 - ease(s, 0, 0.45)) + 0.3 * Math.sin(Math.PI * ease(s, 0.45, 1)) };
}

/** Steps for a given speed: how far one full cycle carries the body, and how long each foot stays down. */
export function gait(speed: number, reach: number): { cycle: number; stance: number } {
  const stance = 0.62 - 0.30 * ease(speed, 0, reach * 8);
  return { cycle: reach / stance, stance };
}

/** A weight on a spring: gives tails, crests and ribbons their follow-through. */
export class Spring {
  v = 0;
  constructor(
    public x = 0,
    private stiffness = 120,
    private damping = 11,
  ) {}

  /** Pulls toward `to`; small sub-steps keep it stable on slow frames. */
  update(to: number, dtMs: number): number {
    let left = Math.min(0.1, dtMs / 1000);
    while (left > 0) {
      const dt = Math.min(0.008, left);
      this.v += ((to - this.x) * this.stiffness - this.v * this.damping) * dt;
      this.x += this.v * dt;
      left -= dt;
    }
    return this.x;
  }
}

const D = new THREE.Vector3();
const POLE = new THREE.Vector3();
const DIR = new THREE.Vector3();
const HIPQ = new THREE.Quaternion();
const Q = new THREE.Quaternion();
const Q2 = new THREE.Quaternion();
const V = new THREE.Vector3();
const W = new THREE.Vector3();
const AXIS = new THREE.Vector3();

/**
 * A leg that reaches for a point on the ground: thigh, shin and foot, and for hind paws the long foot bone between.
 * All bones rest without rotation, so a bone's turn is simply from its resting direction to the wanted one.
 */
export class Leg {
  /** Where the foot stands at rest, in the model. */
  readonly home = new THREE.Vector3();
  private readonly hip = new THREE.Vector3();
  private readonly a: THREE.Vector3;
  private readonly b: THREE.Vector3;
  private readonly c: THREE.Vector3 | null;
  private readonly la: number;
  private readonly lb: number;

  constructor(
    private thigh: THREE.Object3D,
    private shin: THREE.Object3D,
    private foot: THREE.Object3D,
    private long: THREE.Object3D | null = null,
  ) {
    this.hip.copy(thigh.position);
    this.a = shin.position.clone();
    this.b = (long ?? foot).position.clone();
    this.c = long ? foot.position.clone() : null;
    this.la = this.a.length();
    this.lb = this.b.length();
    for (let o: THREE.Object3D | null = foot; o && (o as THREE.Bone).isBone; o = o.parent) this.home.add(o.position);
  }

  /**
   * body: the bone the leg hangs from, `at` and `q` its place and turn in the model. target: where the foot goes.
   * pitch / yaw: how the foot is held; fold bends the long foot bone (hind paws in the air).
   */
  reach(at: THREE.Vector3, q: THREE.Quaternion, target: THREE.Vector3, pitch: number, yaw: number, fold = 0): void {
    HIPQ.copy(q).invert();
    D.copy(target);
    if (this.c) D.sub(V.copy(this.c).applyAxisAngle(AXIS.set(0, 0, 1), fold).applyAxisAngle(AXIS.set(0, 1, 0), yaw));
    D.sub(at).applyQuaternion(HIPQ).sub(this.hip);
    const max = (this.la + this.lb) * 0.995;
    const dist = clamp(D.length(), Math.abs(this.la - this.lb) * 1.05 + 1e-3, max);
    DIR.copy(D).normalize();
    // The knee keeps to the side it bends to at rest.
    POLE.copy(this.a).addScaledVector(DIR, -this.a.dot(DIR));
    if (POLE.lengthSq() < 1e-6) POLE.set(1, 0, 0);
    POLE.normalize();
    const cos = clamp((this.la * this.la + dist * dist - this.lb * this.lb) / (2 * this.la * dist), -1, 1);
    const sin = Math.sqrt(1 - cos * cos);
    V.copy(DIR).multiplyScalar(this.la * cos).addScaledVector(POLE, this.la * sin); // hip to knee
    W.copy(DIR).multiplyScalar(dist).sub(V); // knee to ankle
    this.thigh.quaternion.setFromUnitVectors(D.copy(this.a).normalize(), V.normalize());
    Q.setFromUnitVectors(D.copy(this.b).normalize(), W.normalize());
    this.shin.quaternion.copy(Q2.copy(this.thigh.quaternion).invert()).multiply(Q);
    // Q is now the shin's turn within the body; hold what follows level with the ground.
    Q.premultiply(q);
    if (this.long) {
      Q2.setFromAxisAngle(AXIS.set(0, 1, 0), yaw).multiply(HIPQ.setFromAxisAngle(AXIS.set(0, 0, 1), fold));
      this.long.quaternion.copy(Q.invert()).multiply(Q2);
      Q.copy(Q2);
    }
    Q2.setFromAxisAngle(AXIS.set(0, 1, 0), yaw).multiply(HIPQ.setFromAxisAngle(AXIS.set(0, 0, 1), pitch));
    this.foot.quaternion.copy(Q.invert()).multiply(Q2);
  }
}

const UP = new THREE.Vector3(0, 1, 0);

/** An insect's leg: hip, knee, and a point that stands on the ground. The knee is held high, above both. */
export class Limb {
  /** Where the foot stands at rest, in the model. */
  readonly rest = new THREE.Vector3();
  private readonly a: THREE.Vector3;
  private readonly b: THREE.Vector3;
  private readonly la: number;
  private readonly lb: number;

  /** `body`: where the bone it hangs from rests. `out`: how far beyond the knee, against hip to knee, the foot rests; unless it has a bone of its own. */
  constructor(
    private thigh: THREE.Object3D,
    private shin: THREE.Object3D,
    body: THREE.Vector3,
    ground: number,
    out = 0.58 / 0.42,
    foot: THREE.Object3D | null = null,
  ) {
    this.a = shin.position.clone();
    if (foot) this.rest.copy(body).add(thigh.position).add(this.a).add(foot.position);
    else {
      this.rest.copy(body).add(thigh.position).add(V.set(this.a.x * (1 + out), 0, this.a.z * (1 + out)));
      this.rest.y = ground;
    }
    this.b = this.rest.clone().sub(body).sub(thigh.position).sub(this.a);
    this.la = this.a.length();
    this.lb = this.b.length();
  }

  /** at, q: the body bone's place and turn in the model; target: where the foot goes. */
  reach(at: THREE.Vector3, q: THREE.Quaternion, target: THREE.Vector3): void {
    HIPQ.copy(q).invert();
    D.copy(target).sub(at).applyQuaternion(HIPQ).sub(this.thigh.position);
    const dist = clamp(D.length(), Math.abs(this.la - this.lb) * 1.05 + 1e-3, (this.la + this.lb) * 0.995);
    DIR.copy(D).normalize();
    POLE.copy(UP).addScaledVector(DIR, -DIR.y);
    if (POLE.lengthSq() < 1e-4) POLE.set(this.a.x, 0, this.a.z);
    POLE.normalize();
    const cos = clamp((this.la * this.la + dist * dist - this.lb * this.lb) / (2 * this.la * dist), -1, 1);
    V.copy(DIR).multiplyScalar(this.la * cos).addScaledVector(POLE, this.la * Math.sqrt(1 - cos * cos)); // hip to knee
    W.copy(DIR).multiplyScalar(dist).sub(V); // knee to foot
    this.thigh.quaternion.setFromUnitVectors(D.copy(this.a).normalize(), V.normalize());
    Q.setFromUnitVectors(D.copy(this.b).normalize(), W.normalize());
    this.shin.quaternion.copy(Q2.copy(this.thigh.quaternion).invert()).multiply(Q);
  }
}

/** Blinks now and then: 0 open, 1 shut. */
export function blink(time: number, seed: number): number {
  const t = (time / 1000 + seed * 7.3) % 3.7;
  const again = seed % 2 > 1 ? (time / 1000 + seed * 7.3 + 0.28) % 7.4 : 1;
  const shut = (x: number) => (x < 0.16 ? Math.sin((x / 0.16) * Math.PI) : 0);
  return Math.max(shut(t), shut(again));
}
