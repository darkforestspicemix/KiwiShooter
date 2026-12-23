import type { BossBrainConfig } from '../systems/boss';
import type { LungeConfig } from './balance';

export type DifficultyId = 'easy' | 'medium' | 'hard';

/** Where a new try starts after the kiwi falls. */
export type RetryFrom = 'wave' | 'map' | 'start';

/** Everything that makes a run easier or harder. 1 means "as written in balance.ts". */
export interface Difficulty {
  id: DifficultyId;
  label: string;
  /** Shown in the menu. */
  blurb: string;
  /** Damage the kiwi takes. */
  damage: number;
  /** Predators per wave, and how many are on the map at once. */
  count: number;
  /** Share of the extra health predators gain from wave to wave. */
  healthGrowth: number;
  bossHealth: number;
  speed: number;
  /** Length of every warning before an attack. */
  warn: number;
  /** Time bosses rest between attacks and stay dazed. */
  rest: number;
  /** Minions a boss calls in. */
  minions: number;
  /** Share of the damage that still gets through the Giant Hedgehog's spines. */
  throughSpines: number;
  healOnClear: number;
  /** Time between collectibles. */
  pickupGap: number;
  /** How much a goal asks for (grubs, how long to hold the nest), the health of whoever is wanted, and the time given. */
  goalNeed: number;
  goalTime: number;
  retry: RetryFrom;
}

export const DIFFICULTIES: Record<DifficultyId, Difficulty> = {
  easy: {
    id: 'easy',
    label: 'EASY',
    blurb: 'Fewer, softer predators. If you fall, retry the same wave.',
    damage: 0.4,
    count: 0.6,
    healthGrowth: 0.25,
    bossHealth: 0.35,
    speed: 0.82,
    warn: 1.5,
    rest: 1.5,
    minions: 0.5,
    throughSpines: 1,
    healOnClear: 50,
    pickupGap: 0.55,
    goalNeed: 0.6,
    goalTime: 1.3,
    retry: 'wave',
  },
  medium: {
    id: 'medium',
    label: 'MEDIUM',
    blurb: 'A fair fight. If you fall, retry the same map.',
    damage: 0.65,
    count: 0.75,
    healthGrowth: 0.55,
    bossHealth: 0.55,
    speed: 0.92,
    warn: 1.25,
    rest: 1.25,
    minions: 0.75,
    throughSpines: 0.75,
    healOnClear: 35,
    pickupGap: 0.75,
    goalNeed: 0.8,
    goalTime: 1.15,
    retry: 'map',
  },
  hard: {
    id: 'hard',
    label: 'HARD',
    blurb: 'Big packs, tough bosses. If you fall, start from the beginning.',
    damage: 0.85,
    count: 0.85,
    healthGrowth: 0.7,
    bossHealth: 0.75,
    speed: 1,
    warn: 1,
    rest: 1,
    minions: 1,
    throughSpines: 0.5,
    healOnClear: 25,
    pickupGap: 0.9,
    goalNeed: 1,
    goalTime: 1,
    retry: 'start',
  },
};

/** The numbers in balance.ts as they stand, for tests and comparisons. Not offered in the game: map 3 is close to unwinnable. */
export const BASELINE: Difficulty = {
  ...DIFFICULTIES.hard, damage: 1, count: 1, healthGrowth: 1, bossHealth: 1, speed: 1, warn: 1, rest: 1, minions: 1, throughSpines: 0.5, healOnClear: 20, pickupGap: 1,
};

export const DIFFICULTY_ORDER: DifficultyId[] = ['easy', 'medium', 'hard'];
export const DEFAULT_DIFFICULTY: DifficultyId = 'medium';

export const isDifficultyId = (v: unknown): v is DifficultyId => typeof v === 'string' && (DIFFICULTY_ORDER as string[]).includes(v);

export function nextDifficulty(id: DifficultyId): DifficultyId {
  return DIFFICULTY_ORDER[(DIFFICULTY_ORDER.indexOf(id) + 1) % DIFFICULTY_ORDER.length];
}

/** One step down, or null on Easy. */
export function easierThan(id: DifficultyId): DifficultyId | null {
  return DIFFICULTY_ORDER[DIFFICULTY_ORDER.indexOf(id) - 1] ?? null;
}

/** A boss's timing on this difficulty: longer warnings, longer rests, fewer calls for help. */
export function easeBoss<A extends string, C extends BossBrainConfig<A>>(cfg: C, d: Difficulty): C {
  const scale = (r: Record<A, number>, k: number) => Object.fromEntries(Object.entries<number>(r).map(([a, ms]) => [a, ms * k])) as Record<A, number>;
  return { ...cfg, roamMs: cfg.roamMs * d.rest, windupMs: scale(cfg.windupMs, d.warn), recoverMs: scale(cfg.recoverMs, d.rest), summonCooldownMs: cfg.summonCooldownMs * d.rest };
}

export function easeLunge(cfg: LungeConfig, d: Difficulty): LungeConfig {
  return { ...cfg, windupMs: cfg.windupMs * d.warn, recoverMs: cfg.recoverMs * d.rest, cooldownMs: cfg.cooldownMs * d.rest };
}

/** Whole points of damage after scaling; a hit always costs at least 1. */
export const damageTaken = (damage: number, d: Difficulty): number => (damage <= 0 ? 0 : Math.max(1, Math.round(damage * d.damage)));

/** How many of `n` minions come: at least one, so the call still means something. */
export const minionCount = (n: number, d: Difficulty): number => Math.max(1, Math.round(n * d.minions));
