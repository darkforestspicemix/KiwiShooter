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
  bounces?: number; // ricochets off obstacles this many times before stopping
  slowMul?: number; // hit enemies move at this fraction of their speed...
  slowMs?: number; // ...for this long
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
  frostFlinger: {
    kind: 'bullet',
    name: 'Frost Flinger',
    short: 'Frost',
    texture: 'frost',
    fireIntervalMs: 190,
    bulletSpeed: 640,
    rangePx: 520,
    damage: 11,
    pellets: 1,
    spreadDeg: 4,
    knockback: 0,
    stunMs: 0,
    slowMul: 0.6, // 40% slower...
    slowMs: 1200, // ...for 1.2 s
  },
  pauaDisc: {
    kind: 'bullet',
    name: 'Pāua Disc',
    short: 'Pāua',
    texture: 'paua',
    fireIntervalMs: 230,
    bulletSpeed: 600,
    rangePx: 720, // total path, bounces included
    damage: 14,
    pellets: 1,
    spreadDeg: 4,
    knockback: 0,
    stunMs: 0,
    bounces: 2, // ricochets off trees, rocks and logs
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

export type EnemyKind = 'rat' | 'cat' | 'possum' | 'dog' | 'boar' | 'stoat' | 'matriarch' | 'hedgehog' | 'bighog';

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
  stoat: {
    kind: 'stoat',
    name: 'Stoat',
    maxHealth: 25,
    speed: 175, // fast, and weaves (see STOAT)
    radius: 12,
    contactDamage: 7,
    contactIntervalMs: 650,
    score: 15,
    knockbackTaken: 1,
  },
  hedgehog: {
    kind: 'hedgehog',
    name: 'Hedgehog',
    maxHealth: 40,
    speed: 85,
    radius: 14,
    contactDamage: 10, // spiny
    contactIntervalMs: 800,
    score: 25,
    knockbackTaken: 0.5,
  },
  bighog: {
    kind: 'bighog',
    name: 'Giant Hedgehog',
    maxHealth: 480, // times the wave's health multiplier: 1440 on wave 15
    speed: 100,
    radius: 30,
    contactDamage: 10, // rolling hits harder: see BIGHOG.rollDamage
    contactIntervalMs: 900,
    score: 1000,
    knockbackTaken: 0,
  },
  matriarch: {
    kind: 'matriarch',
    name: 'Stoat Matriarch',
    maxHealth: 650, // times the wave's health multiplier: 1625 on wave 10
    speed: 115, // between attacks; her lunges and tunnelling are much faster
    radius: 24,
    contactDamage: 10,
    contactIntervalMs: 900,
    score: 800,
    knockbackTaken: 0,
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

export type BoarAttack = 'charge' | 'stomp' | 'summon';

/** The Wild Boar, boss of every 5th wave. Every attack has a wind-up the player can read. */
export const BOAR = {
  roamMs: 1300, // chases between attacks
  windupMs: { charge: 800, stomp: 750, summon: 650 } satisfies Record<BoarAttack, number>,
  actCapMs: { charge: 2000, stomp: 120, summon: 120 } satisfies Record<BoarAttack, number>,
  recoverMs: { charge: 700, stomp: 600, summon: 500 } satisfies Record<BoarAttack, number>,
  summonAttack: 'summon' as BoarAttack,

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

/** Stoats run in a weave, so they are harder to hit at range. */
export const STOAT = {
  weaveAmplitude: 0.7, // radians either side of the direct heading
  weavePeriodMs: 700,
};

export type MatriarchAttack = 'burrow' | 'lunge' | 'pack';

/** The Stoat Matriarch, boss of the Winter Alps. */
export const MATRIARCH = {
  roamMs: 1300,
  windupMs: { burrow: 500, lunge: 350, pack: 600 } satisfies Record<MatriarchAttack, number>,
  actCapMs: { burrow: 4500, lunge: 3500, pack: 120 } satisfies Record<MatriarchAttack, number>,
  recoverMs: { burrow: 700, lunge: 600, pack: 500 } satisfies Record<MatriarchAttack, number>,
  summonAttack: 'pack' as MatriarchAttack,
  summonCooldownMs: 8000,
  enrageAt: 0.4,
  enrageWindupMul: 0.7,
  enrageRecoverMul: 0.7,
  enrageSpeedMul: 1.25,

  // Burrow: dives under the snow (can't be hit), a bump tunnels toward the kiwi, then it bursts out.
  burrowSpeed: 260,
  burrowMaxMs: 2400,
  surfaceWarnMs: 550, // red ring before it erupts
  surfaceRadius: 115,
  surfaceDamage: 20,
  surfaceDazeMs: 1200, // after bursting out she is dazed...
  surfaceDazeDamageMul: 1.5, // ...and takes extra damage: the reward for dodging the eruption
  // Lunge: three quick pounces in a row, each aimed at where the kiwi is.
  lunges: 3,
  lungeWindupMs: 260,
  lungeSpeed: 640,
  lungePx: 220,
  lungeDamage: 16,
  lungeMaxRange: 320,
  // Pack: calls stoats.
  packCount: 3,
  enragePackCount: 5,
  maxStoatsForPack: 6,
  dazeTaken: 0.35,
};

/** Hedgehogs curl up when hit: half damage while curled, then a pause before they can curl again. */
export const HEDGEHOG = {
  curlMs: 1000,
  curlCooldownMs: 1500,
  curledDamageMul: 0.5,
};

export type BighogAttack = 'roll' | 'quills' | 'call';

/** The Giant Hedgehog, boss of the Coast. Spines block most damage from the front. */
export const BIGHOG = {
  roamMs: 1200,
  windupMs: { roll: 800, quills: 650, call: 600 } satisfies Record<BighogAttack, number>,
  actCapMs: { roll: 2800, quills: 400, call: 120 } satisfies Record<BighogAttack, number>,
  recoverMs: { roll: 500, quills: 600, call: 500 } satisfies Record<BighogAttack, number>,
  summonAttack: 'call' as BighogAttack,
  summonCooldownMs: 9000,
  enrageAt: 0.4,
  enrageWindupMul: 0.7,
  enrageRecoverMul: 0.7,
  enrageSpeedMul: 1.25,

  frontArcDeg: 45, // shots arriving within ±45° of its face...
  // ...lose part of their damage (Difficulty.throughSpines): hit it from the side or behind
  turnDegPerSec: 50, // slower than a kiwi circling it, so its sides can be reached

  rollSpeed: 460,
  rollMs: 2000,
  rollDamage: 18, // at most once per roll: after hitting, it rolls on through
  rollMaxBounces: 2, // the roll ends at the second bounce (then dizzy)
  rollDamageTakenMul: 0.25, // a rolling ball of spines is hard to hurt...
  dizzyMs: 1800, // ...but it is dizzy afterwards...
  dizzyDamageMul: 1.6, // ...and takes extra damage from any side

  quillCount: 14,
  quillSpeed: 300,
  quillRange: 600,
  quillDamage: 8,
  enrageQuillVolleys: 2,

  callCount: 2,
  enrageCallCount: 3,
  maxHedgehogsForCall: 4,
  dazeTaken: 0.35,
};

/** Coast map: the tide floods the bottom of the map now and then. */
export const COAST = {
  firstTideMs: 25000,
  tideEveryMs: 40000, // from one tide to the next
  warnMs: 4000, // "The tide is coming in!" before the water rises
  riseMs: 2500,
  highMs: 12000, // at full height
  fallMs: 2500,
  floodDepth: 520, // px from the bottom edge at high tide (world is 1600 tall)
  waterSpeedMul: 0.55, // everyone wades
  rockPools: 6, // boulders and driftwood use the usual obstacle counts (OBSTACLES)
};

/** Winter map features. */
export const WINTER = {
  icePatches: 7,
  iceMinRadius: 90,
  iceMaxRadius: 170,
  iceGrip: 2.2, // how quickly velocity follows input on ice (per second); off ice it is instant
  drifts: 14,
  driftHealth: 40,
  snowfall: true,
};

export interface EnemyMixEntry {
  kind: EnemyKind;
  fromWave: number;
  weight: number; // relative chance when first available
  weightPerWave: number; // added for every wave after fromWave
  hint?: string; // shown the first time this enemy appears
}

/** Which predators each wave draws from. Rats arrive in packs; the others arrive alone. */
export const BUSH_MIX: EnemyMixEntry[] = [
  { kind: 'rat', fromWave: 1, weight: 10, weightPerWave: 0 },
  { kind: 'cat', fromWave: 2, weight: 3, weightPerWave: 0.6, hint: 'Cats crouch, then pounce. Sidestep!' },
  { kind: 'possum', fromWave: 3, weight: 3, weightPerWave: 0.5, hint: 'Possums throw from range. Use the trees as cover.' },
  { kind: 'dog', fromWave: 4, weight: 1.5, weightPerWave: 0.5, hint: 'Dogs charge in a line. Make them hit a tree!' },
];

/** Winter Alps (waves 6-10): stoats join; everything else is already known. */
export const WINTER_MIX: EnemyMixEntry[] = [
  { kind: 'stoat', fromWave: 6, weight: 7, weightPerWave: 0.5, hint: 'Stoats weave as they run. Lead your shots, or let them come close.' },
  { kind: 'rat', fromWave: 6, weight: 4, weightPerWave: 0 },
  { kind: 'cat', fromWave: 6, weight: 3, weightPerWave: 0.3 },
  { kind: 'possum', fromWave: 6, weight: 2.5, weightPerWave: 0.3 },
  { kind: 'dog', fromWave: 7, weight: 1.5, weightPerWave: 0.4 },
];

/** Coast (waves 11-15): hedgehogs join. */
export const COAST_MIX: EnemyMixEntry[] = [
  { kind: 'hedgehog', fromWave: 11, weight: 4, weightPerWave: 0.4, hint: 'Hedgehogs curl up when hit. Keep shooting, or use the Mortar.' },
  { kind: 'stoat', fromWave: 11, weight: 4, weightPerWave: 0.3 },
  { kind: 'rat', fromWave: 11, weight: 4, weightPerWave: 0 },
  { kind: 'cat', fromWave: 11, weight: 2.5, weightPerWave: 0.3 },
  { kind: 'possum', fromWave: 11, weight: 2, weightPerWave: 0.3 },
  { kind: 'dog', fromWave: 12, weight: 1.5, weightPerWave: 0.4 },
];

/** Enemies that arrive in packs rather than alone. */
export const PACK_KINDS: EnemyKind[] = ['rat', 'stoat'];

export const SPAWNER = {
  /** Minions a boss calls in get this share of the wave's extra health (0.5: x2 instead of x3 at wave 15). */
  summonHealthShare: 0.5,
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
};

export type GoalKind = 'forage' | 'bounty' | 'nest';

/** Waves with something to do besides surviving. Counts and times are for Hard; Difficulty scales them. */
export const GOALS = {
  roundsPerMap: 3, // in the modes made of one goal
  /** Predators keep coming until the goal is settled, but fewer at once and less often than in a plain wave. */
  pressure: { alive: 0.5, interval: 1.7 },
  retreatMs: 1400, // when it is settled, the rest run off
  rewardDelayMs: 1500, // a moment to enjoy it before the cards
  readyMs: 1500, // the clock starts a little after the announcement
  forage: {
    need: 20,
    seconds: 90,
    carry: 5,
    slowPerGrub: 0.07, // five grubs: a third slower
    onMap: 9,
    clusterMax: 3,
    regrowMs: 900,
    minFromBurrow: 280,
    maxFromBurrow: 800,
    reachPx: 38,
    burrowReachPx: 84,
    spill: 3, // shaken loose by a hit
    spillGraceMs: 700,
    trailGapPx: 27,
    scorePerGrub: 15,
  },
  nest: {
    eggs: 3,
    seconds: 65,
    raiders: ['rat', 'stoat', 'hedgehog'] as EnemyKind[], // the others keep the kiwi busy
    maxRaiders: 4, // after the eggs at the same time; Difficulty.goalNeed scales it
    othersShare: 0.4, // cats, dogs and possums: never more of the crowd than this, so thieves keep coming
    thiefSpeed: 80, // px/s at most, whoever it is: an egg is heavy
    grabPx: 26,
    graceMs: 2000, // a dropped egg can't be snatched again at once
    reachPx: 44,
    minSpawnFromNest: 560,
    scorePerEgg: 150,
  },
  bounty: {
    seconds: 60,
    health: 600,
    healthPerMap: 0.45, // more on each later map
    score: 400,
    thief: { speedMul: 1.3, honeyEveryMs: 9000, healShare: 0.2, reachPx: 34 },
    ghost: { everyHealth: 0.22, hiddenMs: 2200, speedMul: 2, puffMs: 220, dazeMs: 700 },
    pack: { guards: 4, shield: 0.25, recallMs: 9000 },
  },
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
