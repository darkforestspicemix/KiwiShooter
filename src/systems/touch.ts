import type { Vec2 } from './movement';

/** The logic behind the on-screen sticks, without any drawing, so it can be tested. */

/** A stick that appears where the thumb lands and follows it when it strays too far. */
export class Stick {
  held = false;
  base: Vec2 = { x: 0, y: 0 };
  knob: Vec2 = { x: 0, y: 0 };

  constructor(readonly radius: number) {}

  press(x: number, y: number): void {
    this.held = true;
    this.base = { x, y };
    this.knob = { x, y };
  }

  move(x: number, y: number): void {
    if (!this.held) return;
    this.knob = { x, y };
    const dx = x - this.base.x;
    const dy = y - this.base.y;
    const d = Math.hypot(dx, dy);
    if (d <= this.radius) return;
    // Out of reach: drag the base along, so turning back answers at once.
    this.base = { x: x - (dx / d) * this.radius, y: y - (dy / d) * this.radius };
  }

  release(): void {
    this.held = false;
    this.knob = { ...this.base };
  }

  /** Direction and how far it is pushed: length 0 to 1. */
  get value(): Vec2 {
    if (!this.held) return { x: 0, y: 0 };
    return { x: (this.knob.x - this.base.x) / this.radius, y: (this.knob.y - this.base.y) / this.radius };
  }
}

/** Below this the thumb is resting, not pushing. */
export const DEAD = 0.16;
/** Pushed this far, the kiwi runs flat out. */
const FULL = 0.62;

/** Walking from the left stick: slow for a small push, full speed well before the rim. Length 0 to 1. */
export function walk(v: Vec2): Vec2 {
  const d = Math.hypot(v.x, v.y);
  if (d < DEAD) return { x: 0, y: 0 };
  const speed = Math.min(1, 0.4 + (0.6 * (d - DEAD)) / (FULL - DEAD));
  return { x: (v.x / d) * speed, y: (v.y / d) * speed };
}

/** Dragged this far, the right stick aims by hand. */
const AIMING = 0.3;
/** Held still this long, it keeps firing at the nearest predator. */
const HOLD_MS = 150;
/** A tap stays wanted for this long, in case the weapon is still recharging. */
const TAP_MS = 350;

/** `none`: don't fire. `aim`: fire along `dir`, `reach` (0 to 1) saying how far. `nearest`: pick a target. */
export type Shot = { how: 'none' } | { how: 'nearest' } | { how: 'aim'; dir: Vec2; reach: number };

/** The right stick: drag to aim and fire, tap (or hold still) to fire at whatever is nearest. */
export class AimStick extends Stick {
  private since = 0;
  private dragged = false;
  private tapUntil = -1;

  start(x: number, y: number, now: number): void {
    this.press(x, y);
    this.since = now;
    this.dragged = false;
    this.tapUntil = -1;
  }

  end(now: number): void {
    if (this.held && !this.dragged) this.tapUntil = now + TAP_MS;
    this.release();
  }

  /** Lets go without firing. */
  cancel(): void {
    this.release();
    this.tapUntil = -1;
  }

  /** The tap's shot has left. */
  fired(): void {
    this.tapUntil = -1;
  }

  shot(now: number): Shot {
    if (!this.held) return now < this.tapUntil ? { how: 'nearest' } : { how: 'none' };
    const v = this.value;
    const d = Math.hypot(v.x, v.y);
    if (d >= AIMING) this.dragged = true;
    if (!this.dragged) return now - this.since >= HOLD_MS ? { how: 'nearest' } : { how: 'none' };
    if (d < DEAD) return { how: 'none' }; // brought back to the middle: hold fire
    return { how: 'aim', dir: { x: v.x / d, y: v.y / d }, reach: Math.min(1, Math.max(0, (d - DEAD) / (0.95 - DEAD))) };
  }
}

/**
 * Which weapon sits on which button. The active one is on the stick; picking another swaps the two,
 * so every other button stays where it was. `order[0]` is the active slot.
 */
export function arrange(order: number[], active: number, available: number[]): number[] {
  const out = order.filter((s) => available.includes(s));
  for (const s of available) if (!out.includes(s)) out.push(s);
  const at = out.indexOf(active);
  if (at > 0) [out[0], out[at]] = [out[at], out[0]];
  return out;
}
