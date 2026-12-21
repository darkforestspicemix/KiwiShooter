import type { PickupKind } from '../config/balance';

export interface PickupConfig {
  maxOnMap: number;
  firstDelayMs: number;
  spawnMinMs: number;
  spawnMaxMs: number;
  weights: Record<PickupKind, number>;
  lowHealthAt: number;
  lowHealthHoneyMul: number;
}

/** Which collectible to drop. Honey is weighted up when the kiwi is low on health. */
export function pickPickupKind(hpFraction: number, cfg: PickupConfig, rng: () => number): PickupKind {
  const w = { ...cfg.weights };
  if (hpFraction < cfg.lowHealthAt) w.honey *= cfg.lowHealthHoneyMul;
  const entries = Object.entries(w) as [PickupKind, number][];
  const total = entries.reduce((s, [, v]) => s + v, 0);
  let r = rng() * total;
  for (const [kind, v] of entries) {
    if (r < v) return kind;
    r -= v;
  }
  return entries[entries.length - 1][0];
}

/** Decides when a collectible appears. Phaser-free and time-driven, so it can be tested. */
export class PickupDirector {
  private nextAt = Infinity;

  constructor(
    private cfg: PickupConfig,
    private rng: () => number,
  ) {}

  start(now: number): void {
    this.nextAt = now + this.cfg.firstDelayMs;
  }

  /** Returns the kind to spawn now, or null. A turn that finds the map full is skipped, not queued. */
  update(now: number, onMap: number, hpFraction: number): PickupKind | null {
    if (now < this.nextAt) return null;
    this.nextAt = now + this.cfg.spawnMinMs + this.rng() * (this.cfg.spawnMaxMs - this.cfg.spawnMinMs);
    if (onMap >= this.cfg.maxOnMap) return null;
    return pickPickupKind(hpFraction, this.cfg, this.rng);
  }
}

/**
 * A temporary extra weapon slot (crate weapons). Selecting it is automatic; when it runs out,
 * the player is put back on the slot they had before.
 */
export class PowerSlot<T> {
  item: T | null = null;
  private until = 0;
  private returnTo = 0;

  constructor(readonly index: number) {}

  /** Grants `item` for `ms`. Returns the slot to select (this one). */
  grant(item: T, now: number, ms: number, currentSlot: number): number {
    if (currentSlot !== this.index) this.returnTo = currentSlot;
    this.item = item;
    this.until = now + ms;
    return this.index;
  }

  /** 1 → 0 as the time runs out; 0 when empty. */
  remaining(now: number): number {
    return this.item ? Math.max(0, this.until - now) : 0;
  }

  /** Expires the item when its time is up. Returns the slot to be on, and the expired item if any. */
  update(now: number, currentSlot: number): { slot: number; expired: T | null } {
    if (!this.item || now < this.until) return { slot: currentSlot, expired: null };
    const expired = this.item;
    this.item = null;
    return { slot: currentSlot === this.index ? this.returnTo : currentSlot, expired };
  }
}
