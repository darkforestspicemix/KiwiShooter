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

export interface WeaponStats {
  name: string;
  fireIntervalMs: number;
  bulletSpeed: number;
  rangePx: number;
  damage: number;
  pellets: number;
  spreadDeg: number;
}

export const WEAPONS: Record<'fernFlinger', WeaponStats> = {
  fernFlinger: {
    name: 'Fern Flinger',
    fireIntervalMs: 180,
    bulletSpeed: 620,
    rangePx: 520,
    damage: 10,
    pellets: 1,
    spreadDeg: 4,
  },
};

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
