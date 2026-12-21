// All gameplay numbers live here, so tuning never touches logic code.

export const WORLD = {
  width: 2400,
  height: 1600,
  tileSize: 64,
};

export const KIWI = {
  maxHealth: 100,
  speed: 220, // px/s
  radius: 18,
};

interface BaseWeaponStats {
  name: string;
  short: string; // label in the weapon bar
  fireIntervalMs: number;
}

/** Fires physical projectiles that fly straight and stop at obstacles. */
export interface BulletWeaponStats extends BaseWeaponStats {
  kind: 'bullet';
  texture: string;
  bulletSpeed: number;
  rangePx: number;
  damage: number; // per pellet
  pellets: number;
  spreadDeg: number; // total fan width (or random jitter for single shots)
  knockback: number; // push speed (px/s) given to an enemy on hit; 0 = none
  stunMs: number; // how long a knocked-back enemy stops chasing
}

/** Lobs a shell over obstacles to the aim point; damages everything in the blast. */
export interface MortarWeaponStats extends BaseWeaponStats {
  kind: 'mortar';
  minRangePx: number;
  rangePx: number;
  flightMs: number;
  damage: number;
  blastRadius: number;
}

export type WeaponStats = BulletWeaponStats | MortarWeaponStats;

export const WEAPONS = {
  fernFlinger: {
    kind: 'bullet',
    name: 'Fern Flinger',
    short: 'Fern',
    texture: 'seed',
    fireIntervalMs: 180,
    bulletSpeed: 620,
    rangePx: 520,
    damage: 10,
    pellets: 1,
    spreadDeg: 4,
    knockback: 0,
    stunMs: 0,
  },
  kauriScatter: {
    kind: 'bullet',
    name: 'Kauri Scatter',
    short: 'Scatter',
    texture: 'kauri',
    fireIntervalMs: 550,
    bulletSpeed: 720,
    rangePx: 280,
    damage: 9, // 6 pellets: 54 point-blank. Its job is crowds and breathing room, not single targets.
    pellets: 6,
    spreadDeg: 32,
    knockback: 380,
    stunMs: 220,
  },
  moaMortar: {
    kind: 'mortar',
    name: 'Moa Egg Mortar',
    short: 'Mortar',
    fireIntervalMs: 1400,
    minRangePx: 80,
    rangePx: 580, // reaches packs as they arrive
    flightMs: 550,
    damage: 40,
    blastRadius: 110,
  },
} as const satisfies Record<string, WeaponStats>;

/** Order in the weapon bar; slot N is selected with key N. */
export const LOADOUT = [WEAPONS.fernFlinger, WEAPONS.kauriScatter, WEAPONS.moaMortar] as const;

export const OBSTACLES = {
  treeCount: 38,
  logCount: 14,
  spawnClearRadius: 200, // keep the spawn point free
};

export interface EnemyStats {
  name: string;
  maxHealth: number;
  speed: number;
  radius: number;
  contactDamage: number;
  contactIntervalMs: number;
  score: number;
}

export const ENEMIES: Record<'rat', EnemyStats> = {
  rat: {
    name: 'Rat',
    maxHealth: 20, // 2 Fern Flinger hits
    speed: 150,
    radius: 12,
    contactDamage: 6,
    contactIntervalMs: 700,
    score: 10,
  },
};

export const SPAWNER = {
  minDistanceFromKiwi: 520, // spawn off-screen-ish
  clearanceFromObstacles: 60,
  packSpreadPx: 45, // how far pack members land from the pack centre
};

/** Wave pacing. Per-wave values are computed in systems/waves.ts from these. */
export const WAVES = {
  firstDelayMs: 2000,
  intermissionMs: 4000,
  baseCount: 6,
  countPerWave: 4,
  baseSpawnIntervalMs: 1200,
  spawnIntervalStepMs: 90,
  minSpawnIntervalMs: 350,
  baseMaxAlive: 12,
  maxAlivePerWave: 4,
  maxAliveCap: 45,
  maxPackSize: 4,
  speedPerWave: 0.05, // +5% enemy speed per wave
  maxSpeedMul: 1.5,
  // Health goes up in steps, not per wave: with 10-damage shots, any small bump turns 2 hits into 3.
  healthStepEveryWaves: 3,
  healthStepMul: 0.5, // waves 1-3: 1x, 4-6: 1.5x, 7-9: 2x ...
  clearBonusPerWave: 50,
  healOnClear: 20,
};

export const FEEL = {
  hitFlashMs: 80,
  kiwiHitShakeMs: 120,
  kiwiHitShakeIntensity: 0.006,
  kiwiInvulnerableMs: 400, // short grace after a hit so swarms don't delete you instantly
};
