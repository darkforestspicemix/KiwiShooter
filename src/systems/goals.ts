import type { Vec2 } from './movement';

/** The rules of each goal, without Phaser, so they can be tested. The parts that move live in src/goals. */

export type Outcome = 'won' | 'lost' | null;

/** Night Foraging: bring `need` grubs home in time, a few at a time. */
export class Forage {
  delivered = 0;
  carried = 0;

  constructor(
    readonly need: number,
    readonly carry: number,
    private slowPerGrub: number,
  ) {}

  /** Picks one up; false when the kiwi's load is full. */
  take(): boolean {
    if (this.carried >= this.carry) return false;
    this.carried++;
    return true;
  }

  /** A hit shakes up to `n` loose. Returns how many fell. */
  spill(n: number): number {
    const lost = Math.min(n, this.carried);
    this.carried -= lost;
    return lost;
  }

  /** At the burrow: everything carried counts. Returns how many. */
  deliver(): number {
    const n = this.carried;
    this.delivered += n;
    this.carried = 0;
    return n;
  }

  /** The more it carries, the slower the kiwi walks. */
  get speedMul(): number {
    return Math.max(0.4, 1 - this.slowPerGrub * this.carried);
  }

  outcome(timeUp: boolean): Outcome {
    return this.delivered >= this.need ? 'won' : timeUp ? 'lost' : null;
  }
}

/** home: in the nest; taken: a thief has it; dropped: on the ground; lost: carried off the map. */
export type EggState = 'home' | 'taken' | 'dropped' | 'lost';

/** Nest Guard: at least one egg must still be around when the time is up. */
export class Nest {
  readonly eggs: EggState[];

  constructor(n: number) {
    this.eggs = Array.from({ length: n }, () => 'home');
  }

  /** Moves an egg on; returns false if that can't happen from where it is now. */
  set(i: number, to: EggState): boolean {
    const from = this.eggs[i];
    const ok: Record<EggState, EggState[]> = { home: ['dropped'], taken: ['home', 'dropped'], dropped: ['taken'], lost: ['taken'] };
    if (!ok[to].includes(from)) return false;
    this.eggs[i] = to;
    return true;
  }

  /** Eggs not lost for good. Whatever a thief still holds when the time is up, it drops as it flees. */
  get left(): number {
    return this.eggs.filter((e) => e !== 'lost').length;
  }

  outcome(timeUp: boolean): Outcome {
    return this.left === 0 ? 'lost' : timeUp ? 'won' : null;
  }
}

export interface Field {
  width: number;
  height: number;
  margin: number;
}

/** A spot to run to: far from the hunter, not too far to reach, and never in a corner next to it. */
export function fleePoint(self: Vec2, hunter: Vec2, field: Field, rng: () => number, tries = 14): Vec2 {
  let best = { x: field.width / 2, y: field.height / 2 };
  let bestScore = -Infinity;
  for (let i = 0; i < tries; i++) {
    const p = { x: field.margin + rng() * (field.width - field.margin * 2), y: field.margin + rng() * (field.height - field.margin * 2) };
    const fromHunter = Math.hypot(p.x - hunter.x, p.y - hunter.y);
    const walk = Math.hypot(p.x - self.x, p.y - self.y);
    // Running past the hunter to get there would be silly.
    const toward = ((p.x - self.x) * (hunter.x - self.x) + (p.y - self.y) * (hunter.y - self.y)) / (Math.max(1, walk) * Math.max(1, Math.hypot(hunter.x - self.x, hunter.y - self.y)));
    const score = Math.min(fromHunter, 700) - walk * 0.35 - Math.max(0, toward) * 500;
    if (score > bestScore) [best, bestScore] = [p, score];
  }
  return best;
}

/** Where a thief leaves the map: straight away from whoever is after it, until it meets an edge. */
export function exitPoint(self: Vec2, hunter: Vec2, field: Field): Vec2 {
  let [dx, dy] = [self.x - hunter.x, self.y - hunter.y];
  if (Math.hypot(dx, dy) < 1) [dx, dy] = [0, -1];
  const reach = (p: number, d: number, size: number) => (d > 0 ? (size - p) / d : d < 0 ? -p / d : Infinity);
  const k = Math.max(0, Math.min(reach(self.x, dx, field.width), reach(self.y, dy, field.height)));
  const clamp = (v: number, size: number) => Math.min(size, Math.max(0, v));
  return { x: clamp(self.x + dx * k, field.width), y: clamp(self.y + dy * k, field.height) };
}

export const atEdge = (p: Vec2, field: Field): boolean => p.x <= field.margin || p.y <= field.margin || p.x >= field.width - field.margin || p.y >= field.height - field.margin;

/** Points along the way something came, each `gap` behind the last: what follows it walks in its footsteps. */
export class Trail {
  private path: Vec2[] = [];

  constructor(private gap: number) {}

  push(p: Vec2): void {
    const last = this.path[0];
    if (last && Math.hypot(p.x - last.x, p.y - last.y) < 4) return;
    this.path.unshift({ x: p.x, y: p.y });
    if (this.path.length > 200) this.path.pop();
  }

  /** Where the `i`-th follower (0 is the first) stands. */
  at(i: number): Vec2 {
    let left = this.gap * (i + 1);
    for (let j = 1; j < this.path.length; j++) {
      const [a, b] = [this.path[j - 1], this.path[j]];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d >= left) return { x: a.x + ((b.x - a.x) * left) / d, y: a.y + ((b.y - a.y) * left) / d };
      left -= d;
    }
    return this.path.at(-1) ?? { x: 0, y: 0 };
  }
}

/** 65000 → "1:05". Rounds up, so it only reads 0:00 when the time is up. */
export function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** 65230 → "1:05.2", for race times. */
export function raceTime(ms: number): string {
  const d = Math.floor(ms / 100);
  return `${Math.floor(d / 600)}:${String(Math.floor(d / 10) % 60).padStart(2, '0')}.${d % 10}`;
}
