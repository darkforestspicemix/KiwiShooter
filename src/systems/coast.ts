/** Tide and spine maths for the Coast. Phaser-free and time-driven, so they can be tested. */

export type TideState = 'out' | 'warning' | 'rising' | 'high' | 'falling';

export interface TideConfig {
  firstTideMs: number;
  tideEveryMs: number;
  warnMs: number;
  riseMs: number;
  highMs: number;
  fallMs: number;
}

/**
 * The tide on a fixed timetable. The first warning starts at `start + firstTideMs`;
 * after that a new warning starts every `tideEveryMs`.
 */
export class TideCycle {
  private start = 0;

  constructor(private cfg: TideConfig) {}

  begin(now: number): void {
    this.start = now;
  }

  private phase(now: number): { state: TideState; t: number } {
    const c = this.cfg;
    const since = now - this.start - c.firstTideMs;
    if (since < 0) return { state: 'out', t: 0 };
    let t = since % c.tideEveryMs;
    for (const [state, len] of [
      ['warning', c.warnMs],
      ['rising', c.riseMs],
      ['high', c.highMs],
      ['falling', c.fallMs],
    ] as const) {
      if (t < len) return { state, t: t / len };
      t -= len;
    }
    return { state: 'out', t: 0 };
  }

  state(now: number): TideState {
    return this.phase(now).state;
  }

  /** Water height from 0 (out) to 1 (high tide). */
  level(now: number): number {
    const { state, t } = this.phase(now);
    if (state === 'rising') return easeInOut(t);
    if (state === 'high') return 1;
    if (state === 'falling') return 1 - easeInOut(t);
    return 0;
  }
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/** The y above which the water reaches, for a flood rising from the bottom edge. */
export function waterLine(worldHeight: number, floodDepth: number, level: number): number {
  return worldHeight - floodDepth * level;
}

/** Difference between two angles, in [0, PI]. */
export function angleGap(a: number, b: number): number {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}

/**
 * Did a shot travelling at `travelAngle` hit the face of something facing `facing`?
 * It did if it was coming toward the face: its travel direction is within `halfArc` of the opposite of the facing.
 */
export function isFrontalHit(facing: number, travelAngle: number, halfArc: number): boolean {
  return angleGap(travelAngle, facing + Math.PI) <= halfArc;
}

/** Giant Hedgehog picks: rolls from range, quills at mid range, calls hedgehogs when allowed. */
export function bighogWeights(distance: number, canSummon: boolean) {
  return {
    roll: distance > 220 ? 3 : 1.5,
    quills: distance > 140 && distance < 500 ? 3 : 1.5,
    call: canSummon ? 2 : 0,
  };
}

/** Reflects a heading off a surface with outward normal angle `normal`. */
export function reflectAngle(heading: number, normal: number): number {
  const vx = Math.cos(heading);
  const vy = Math.sin(heading);
  const nx = Math.cos(normal);
  const ny = Math.sin(normal);
  const dot = vx * nx + vy * ny;
  return Math.atan2(vy - 2 * dot * ny, vx - 2 * dot * nx);
}
