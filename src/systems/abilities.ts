import type { Vec2 } from './movement';

/** A meter that fills from dealt damage and is spent all at once. */
export class ChargeMeter {
  value = 0;

  constructor(readonly max: number) {}

  get fraction(): number {
    return this.max > 0 ? this.value / this.max : 0;
  }

  get isFull(): boolean {
    return this.value >= this.max;
  }

  add(amount: number): void {
    if (amount > 0) this.value = Math.min(this.max, this.value + amount);
  }

  /** Empties the meter if it is full. Returns true if it was spent. */
  consume(): boolean {
    if (!this.isFull) return false;
    this.value = 0;
    return true;
  }
}

/**
 * Charges that recharge one at a time (like a cooldown with a stack).
 * With max 1 it behaves exactly like a plain cooldown. Time is passed in, so it can be tested.
 */
export class Charges {
  private pending: number[] = []; // when each spent charge comes back, in order

  constructor(
    public max: number,
    readonly rechargeMs: number,
  ) {}

  available(now: number): number {
    this.pending = this.pending.filter((t) => t > now);
    return Math.max(0, this.max - this.pending.length);
  }

  tryUse(now: number): boolean {
    if (this.available(now) <= 0) return false;
    const queueEnd = this.pending.length ? this.pending[this.pending.length - 1] : now;
    this.pending.push(Math.max(now, queueEnd) + this.rechargeMs);
    return true;
  }

  /** 1 when all charges are back; otherwise how far the next one has recharged. */
  progress(now: number): number {
    if (this.available(now) >= this.max) return 1;
    return 1 - (this.pending[0] - now) / this.rechargeMs;
  }
}

/**
 * Short burst of movement on a cooldown. It ends after `distancePx` (checked with travelled()),
 * or after `maxDurationMs` as a safety cap. Time is passed in, so it can be tested.
 */
export class Dash {
  readonly charges: Charges;
  direction: Vec2 = { x: 1, y: 0 };
  private from: Vec2 = { x: 0, y: 0 };
  private until = 0;

  constructor(
    readonly distancePx: number,
    readonly maxDurationMs: number,
    cooldownMs: number,
    charges = 1,
  ) {
    this.charges = new Charges(charges, cooldownMs);
  }

  isActive(now: number): boolean {
    return now < this.until;
  }

  /** Starts a dash from `from` in `direction` (a unit vector). Returns false if on cooldown. */
  tryStart(now: number, from: Vec2, direction: Vec2): boolean {
    if (!this.charges.tryUse(now)) return false;
    this.direction = direction;
    this.from = { ...from };
    this.until = now + this.maxDurationMs;
    return true;
  }

  /** Reports the current position; ends the dash once it has covered its distance. */
  travelled(pos: Vec2): void {
    if (Math.hypot(pos.x - this.from.x, pos.y - this.from.y) >= this.distancePx) this.until = 0;
  }
}

/** Dash where you are moving; if standing still, dash towards the crosshair. Always a unit vector. */
export function dashDirection(move: Vec2, aimAngle: number): Vec2 {
  const len = Math.hypot(move.x, move.y);
  if (len > 0) return { x: move.x / len, y: move.y / len };
  return { x: Math.cos(aimAngle), y: Math.sin(aimAngle) };
}
