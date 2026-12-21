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
  pierce?: number; // extra enemies each shot passes through (upgrade)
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
  cluster?: number; // small follow-up blasts around the impact (upgrade)
}

/** Flies out, then back to the kiwi, passing through enemies (each can be hit once per pass). */
export interface BoomerangWeaponStats extends BaseWeaponStats {
  kind: 'boomerang';
  speed: number;
  returnSpeed: number;
  rangePx: number;
  damage: number;
}

/** Beetles that steer toward the nearest enemy. */
export interface HomingWeaponStats extends BaseWeaponStats {
  kind: 'homing';
  perShot: number;
  speed: number;
  turnRateDeg: number; // per second
  seekRangePx: number;
  lifetimeMs: number;
  damage: number;
}

export type WeaponStats = BulletWeaponStats | MortarWeaponStats | BoomerangWeaponStats | HomingWeaponStats;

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

/** Crate weapons: 15 s in a temporary slot 4. */
export const POWER_WEAPONS = {
  hailGatling: {
    kind: 'bullet',
    name: 'Hail Gatling',
    short: 'Hail',
    texture: 'hail',
    fireIntervalMs: 60,
    bulletSpeed: 820,
    rangePx: 520,
    damage: 7, // ~115 damage per second, about twice the Fern
    pellets: 1,
    spreadDeg: 12,
    knockback: 0,
    stunMs: 0,
  },
  boomerang: {
    kind: 'boomerang',
    name: 'Harakeke Boomerang',
    short: 'Boomerang',
    fireIntervalMs: 380,
    speed: 620,
    returnSpeed: 700,
    rangePx: 380,
    damage: 16, // hits every enemy in its path, going out and coming back
  },
  huhuSwarm: {
    kind: 'homing',
    name: 'Huhu Swarm',
    short: 'Huhu',
    fireIntervalMs: 240,
    perShot: 2,
    speed: 360,
    turnRateDeg: 300,
    seekRangePx: 450,
    lifetimeMs: 1800,
    damage: 11,
  },
} as const satisfies Record<string, WeaponStats>;


export const OBSTACLES = {
  treeCount: 38,
  logCount: 14,
  spawnClearRadius: 200, // keep the spawn point free
};

export type EnemyKind = 'rat' | 'cat' | 'possum' | 'dog' | 'boar';

export interface EnemyStats {
  kind: EnemyKind;
  name: string;
  maxHealth: number;
  speed: number;
  radius: number;
  contactDamage: number;
  contactIntervalMs: number;
  score: number;
  knockbackTaken: number; // 1 = full Scatter knockback, 0 = immovable
}

export const ENEMIES: Record<EnemyKind, EnemyStats> = {
  rat: {
    kind: 'rat',
    name: 'Rat',
    maxHealth: 20, // 2 Fern Flinger hits
    speed: 150,
    radius: 12,
    contactDamage: 6,
    contactIntervalMs: 700,
    score: 10,
    knockbackTaken: 1,
  },
  cat: {
    kind: 'cat',
    name: 'Cat',
    maxHealth: 40,
    speed: 125,
    radius: 14,
    contactDamage: 8, // pounce hits harder: see CAT.pounceDamage
    contactIntervalMs: 700,
    score: 25,
    knockbackTaken: 0.8,
  },
  possum: {
    kind: 'possum',
    name: 'Possum',
    maxHealth: 30,
    speed: 115,
    radius: 14,
    contactDamage: 5,
    contactIntervalMs: 700,
    score: 25,
    knockbackTaken: 1,
  },
  dog: {
    kind: 'dog',
    name: 'Dog',
    maxHealth: 100,
    speed: 105,
    radius: 18,
    contactDamage: 12, // charge hits harder: see DOG.chargeDamage
    contactIntervalMs: 800,
    score: 50,
    knockbackTaken: 0.25,
  },
  boar: {
    kind: 'boar',
    name: 'Wild Boar',
    maxHealth: 800, // times the wave's health multiplier: 1200 on wave 5
    speed: 95,
    radius: 30,
    contactDamage: 14, // charge hits harder: see BOAR.chargeDamage
    contactIntervalMs: 800,
    score: 500,
    knockbackTaken: 0, // immovable
  },
};

/** Wind-up → lunge → recover cycle shared by the cat's pounce and the dog's charge. */
export interface LungeConfig {
  triggerRange: number; // start winding up when the kiwi is this close
  windupMs: number; // telegraph: the enemy stops and shows "!"
  lungeMs: number; // safety cap; normally the lunge ends by distance (see below)
  overshootPx: number; // lunge this far past where the kiwi was at wind-up
  maxLungePx: number;
  recoverMs: number;
  cooldownMs: number; // after recovering, before the next wind-up
}

export const CAT = {
  lunge: { triggerRange: 230, windupMs: 450, lungeMs: 700, overshootPx: 70, maxLungePx: 320, recoverMs: 550, cooldownMs: 1800 } satisfies LungeConfig,
  pounceSpeed: 620,
  pounceDamage: 16,
};

export const DOG = {
  lunge: { triggerRange: 380, windupMs: 700, lungeMs: 1500, overshootPx: 160, maxLungePx: 560, recoverMs: 600, cooldownMs: 2600 } satisfies LungeConfig,
  chargeSpeed: 540,
  chargeDamage: 20,
  wallStunMs: 1400, // charging into a tree or log dazes the dog
};

export const POSSUM = {
  minRange: 260, // backs off when closer
  maxRange: 400, // closes in when further
  strafeSpeedMul: 0.6,
  strafeFlipMs: 1800,
  throwRange: 480,
  throwIntervalMs: 2200,
  throwWindupMs: 350,
  shotSpeed: 330,
  shotRange: 560,
  shotDamage: 9,
};

export type BossAttack = 'charge' | 'stomp' | 'summon';

/** The Wild Boar, boss of every 5th wave. Every attack has a wind-up the player can read. */
export const BOAR = {
  roamMs: 1300, // chases between attacks
  windupMs: { charge: 800, stomp: 750, summon: 650 } satisfies Record<BossAttack, number>,
  actCapMs: { charge: 2000, stomp: 120, summon: 120 } satisfies Record<BossAttack, number>,
  recoverMs: { charge: 700, stomp: 600, summon: 500 } satisfies Record<BossAttack, number>,

  chargeMinRange: 260, // prefers charging when the kiwi is at least this far
  chargeSpeed: 560,
  chargeOvershootPx: 220,
  chargeMaxPx: 750,
  chargeDamage: 25,
  wallStunMs: 2200, // charging into a tree or log stuns it...
  wallStunDamageMul: 1.5, // ...and it takes extra damage meanwhile

  stompMaxRange: 200, // only stomps when the kiwi is this close
  stompRadius: 170,
  stompDamage: 22,

  summonCount: 4,
  summonCooldownMs: 7000,
  maxRatsForSummon: 8, // won't summon if this many rats are already out

  enrageAt: 0.4, // below 40% health
  enrageWindupMul: 0.7,
  enrageRecoverMul: 0.7,
  enrageSpeedMul: 1.3,
  enrageSummonCount: 6,

  dazeTaken: 0.35, // Kiwi Call daze is much shorter on the boss
};

export interface EnemyMixEntry {
  kind: EnemyKind;
  fromWave: number;
  weight: number; // relative chance when first available
  weightPerWave: number; // added for every wave after fromWave
  hint?: string; // shown the first time this enemy appears
}

/** Which predators each wave draws from. Rats arrive in packs; the others arrive alone. */
export const ENEMY_MIX: EnemyMixEntry[] = [
  { kind: 'rat', fromWave: 1, weight: 10, weightPerWave: 0 },
  { kind: 'cat', fromWave: 2, weight: 3, weightPerWave: 0.6, hint: 'Cats crouch, then pounce. Sidestep!' },
  { kind: 'possum', fromWave: 3, weight: 3, weightPerWave: 0.5, hint: 'Possums throw from range. Use the trees as cover.' },
  { kind: 'dog', fromWave: 4, weight: 1.5, weightPerWave: 0.5, hint: 'Dogs charge in a line. Make them hit a tree!' },
];

export const SPAWNER = {
  minDistanceFromKiwi: 520, // spawn off-screen-ish
  clearanceFromObstacles: 60,
  packSpreadPx: 45, // how far pack members land from the pack centre
};

/** Wave pacing. Per-wave values are computed in systems/waves.ts from these. */
export const WAVES = {
  bossEvery: 5, // waves 5, 10, 15... are a Wild Boar fight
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

/** Space: a short dash with brief invulnerability. */
export const DODGE = {
  speed: 700,
  distancePx: 140, // the dash ends after this far (frame-rate independent)
  maxDurationMs: 400, // safety cap, e.g. if blocked by a tree
  cooldownMs: 1100, // counted from the start of the dash
  ghostEveryMs: 35, // afterimage spacing
};

/** E / right click: shockwave that charges up as you deal damage. */
export const KIWI_CALL = {
  maxCharge: 100,
  chargePerDamage: 0.2, // 500 damage dealt fills it: roughly once every wave or two early on
  radius: 280,
  damage: 25,
  knockback: 650,
  minKnockbackTaken: 0.6, // even dogs get shoved properly
  stunMs: 1300,
  invulnerableMs: 400,
};

export type PickupKind = 'honey' | 'feather' | 'crate';

/** Collectibles that turn up on the map from time to time. */
export const PICKUPS = {
  maxOnMap: 2,
  firstDelayMs: 15000,
  spawnMinMs: 25000,
  spawnMaxMs: 35000,
  lifetimeMs: 15000,
  blinkMs: 3000, // blinks for the last 3 s
  radius: 22,
  minDistanceFromKiwi: 250,
  maxDistanceFromKiwi: 900, // close enough to be worth the walk
  weights: { honey: 4, feather: 3, crate: 1.75 } satisfies Record<PickupKind, number>, // crate ≈ 1 in 5
  lowHealthAt: 0.5,
  lowHealthHoneyMul: 2.5, // honey is likelier when you need it
  honeyHeal: 30,
  featherCharge: 0.35, // share of the Kiwi Call meter
  crateDurationMs: 15000,
};

/** What each upgrade card adds per stack. Applied in systems/upgrades.ts. */
export const UPGRADE_TUNING = {
  mainDamagePerStack: 0.2, // +20% damage
  mainRatePerStack: 0.15, // +15% fire rate
  mainPiercePerStack: 1,
  scatterPelletsPerStack: 2,
  scatterSpreadPerStack: 6, // degrees, so extra seeds widen the fan a little
  scatterPushPerStack: 0.4, // +40% knockback
  mortarClusterCount: 3,
  mortarClusterRadiusMul: 0.55,
  mortarClusterDamageMul: 0.5,
  mortarClusterSpreadPx: 80,
  mortarQuickPerStack: 0.25, // −25% cooldown, multiplied per stack
  maxHealthPerStack: 20,
  dashChargesPerStack: 1,
  callChargePerStack: 0.25, // +25% Kiwi Call charge rate
};

/** Chapter flow: pauses between the boss and the upgrade cards / portal / prize. */
export const CHAPTER_FLOW = {
  afterBossMs: 1500,
  portalRadius: 34,
  travelFadeMs: 600,
};

export const FEEL = {
  hitFlashMs: 80,
  kiwiHitShakeMs: 120,
  kiwiHitShakeIntensity: 0.006,
  kiwiInvulnerableMs: 400, // short grace after a hit so swarms don't delete you instantly
};
