import type { EnemyKind, EnemyMixEntry, LungeConfig } from '../config/balance';

export type LungeState = 'chase' | 'windup' | 'lunge' | 'recover';

/** Time-driven wind-up → lunge → recover cycle. Phaser-free, so it can be tested. */
export class Lunge {
  state: LungeState = 'chase';
  private until = 0;
  private readyAt = 0;

  constructor(private cfg: LungeConfig) {}

  /** Fresh spawn: no instant attack, half a cooldown first. */
  reset(now: number): void {
    this.state = 'chase';
    this.until = 0;
    this.readyAt = now + this.cfg.cooldownMs / 2;
  }

  /** Advances the cycle. Returns the new state when it changes, otherwise null. */
  update(now: number, distanceToTarget: number): LungeState | null {
    switch (this.state) {
      case 'chase':
        if (distanceToTarget <= this.cfg.triggerRange && now >= this.readyAt) return this.enter('windup', now + this.cfg.windupMs);
        return null;
      case 'windup':
        return now >= this.until ? this.enter('lunge', now + this.cfg.lungeMs) : null;
      case 'lunge':
        return now >= this.until ? this.enter('recover', now + this.cfg.recoverMs) : null;
      case 'recover':
        if (now < this.until) return null;
        this.readyAt = now + this.cfg.cooldownMs;
        return this.enter('chase', 0);
    }
  }

  /** Ends a lunge normally (it covered its distance). */
  endLunge(now: number): void {
    if (this.state === 'lunge') this.enter('recover', now + this.cfg.recoverMs);
  }

  /** Cuts a wind-up or lunge short (knocked back, hit a wall). Recovers for `recoverMs`. */
  interrupt(now: number, recoverMs = this.cfg.recoverMs): void {
    if (this.state === 'chase') return;
    this.enter('recover', now + recoverMs);
  }

  private enter(state: LungeState, until: number): LungeState {
    this.state = state;
    this.until = until;
    return state;
  }
}

export type RangeIntent = 'approach' | 'retreat' | 'hold';

/** What a ranged enemy should do to stay between `min` and `max` from its target. */
export function rangeIntent(distance: number, min: number, max: number): RangeIntent {
  if (distance > max) return 'approach';
  if (distance < min) return 'retreat';
  return 'hold';
}

/** How far a lunge should travel: past where the target was, but never beyond the cap. */
export function lungeDistance(distanceAtWindup: number, overshootPx: number, maxLungePx: number): number {
  return Math.min(maxLungePx, Math.max(0, distanceAtWindup) + overshootPx);
}

/** Weight of each enemy in a given wave (0 before it is unlocked). */
export function mixWeights(wave: number, mix: EnemyMixEntry[]): { kind: EnemyKind; weight: number }[] {
  return mix.map((m) => ({
    kind: m.kind,
    weight: wave < m.fromWave ? 0 : Math.max(0, m.weight + m.weightPerWave * (wave - m.fromWave)),
  }));
}

/** Weighted random pick of which enemy to spawn next. */
export function pickEnemyKind(wave: number, rng: () => number, mix: EnemyMixEntry[]): EnemyKind {
  const weights = mixWeights(wave, mix);
  const total = weights.reduce((sum, w) => sum + w.weight, 0);
  if (total <= 0) return mix[0].kind;
  let r = rng() * total;
  for (const w of weights) {
    if (w.weight <= 0) continue;
    if (r < w.weight) return w.kind;
    r -= w.weight;
  }
  return weights.filter((w) => w.weight > 0).at(-1)!.kind; // floating-point edge
}

/** Enemies that appear for the first time in this wave. */
export function newKindsInWave(wave: number, mix: EnemyMixEntry[]): EnemyMixEntry[] {
  return mix.filter((m) => m.fromWave === wave);
}

/** A pool of light on the ground. */
export interface Light {
  x: number;
  y: number;
  r: number;
}

/**
 * For those who fear the light: if what they are after stands in a pool of it, where to go instead (along its edge) and
 * whether they are there yet. Null when nothing keeps them.
 */
export function edgeOfLight(from: { x: number; y: number }, target: { x: number; y: number }, lights: readonly Light[], gap: number, side: number): { to: { x: number; y: number }; at: boolean } | null {
  const pool = lights.find((l) => Math.hypot(target.x - l.x, target.y - l.y) < l.r);
  if (!pool) return null;
  const a = Math.atan2(from.y - pool.y, from.x - pool.x) + side * 0.35;
  const r = pool.r + gap;
  return { to: { x: pool.x + Math.cos(a) * r, y: pool.y + Math.sin(a) * r }, at: Math.hypot(from.x - pool.x, from.y - pool.y) < r + 40 };
}

/** One pulled along behind another at the end of a rope: where it ends up, and which way it faces. */
export function ropeStep(me: { x: number; y: number }, ahead: { x: number; y: number }, gap: number): { x: number; y: number; angle: number } {
  const angle = Math.atan2(ahead.y - me.y, ahead.x - me.x);
  return { x: ahead.x - Math.cos(angle) * gap, y: ahead.y - Math.sin(angle) * gap, angle };
}
