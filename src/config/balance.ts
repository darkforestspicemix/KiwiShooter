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
  shards?: { count: number; mul: number; rangePx: number }; // needles it bursts into, wherever it ends
  venom?: number; // its burn is poison, which adds up over this many hits
  parry?: boolean; // knocks enemy shots out of the air
  bounces?: number; // ricochets off obstacles this many times before stopping
  slowMul?: number; // hit enemies move at this fraction of their speed...
  slowMs?: number; // ...for this long
  burnDamage?: number; // sets enemies on fire: this much every BURN_TICK_MS...
  burnMs?: number; // ...for this long
  chain?: number; // sparks jump on to this many enemies nearby...
  chainRange?: number; // ...at most this far from one to the next...
  chainMul?: number; // ...for this share of the damage
  splashRadius?: number; // bursts on the first thing it hits, reaching this far...
  splashMul?: number; // ...for this share of the damage
  hitRadius?: number; // wider than its picture's middle line: a wave rather than a bullet
  startlePx?: number; // firing it shakes whatever hangs from the ceiling loose, this far around
  recoilPx?: number; // firing it throws the kiwi back this far
  freeze?: { hits: number; ms: number }; // this many hits in quick succession, and it stands there like a block of ice
  crack?: boolean; // goes straight through shells and spines
  dizzyMs?: number; // whoever is light enough goes round and round for this long
  rehitMs?: number; // hits the same one again and again, this often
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
  look?: MortarLook; // what flies, if not an egg
  lureMs?: number; // stands there this long before it bursts...
  lurePx?: number; // ...and everyone this close goes for it instead of the kiwi
  /** While it stands there, it drags predators in and wears them down (Sand Vortex). */
  pull?: { px: number; speed: number; everyMs: number; damage: number };
  /** A cloud stays where it burst, as wide as the blast (Mushroom Pot). */
  cloud?: { ms: number; everyMs: number; damage: number; slowMul: number; look?: 'spores' | 'lava' };
  /** Bursts again on the same spot (Pocket Geyser). */
  again?: { times: number; everyMs: number };
  /** Whoever it catches goes up in the air, and lands this far off, dazed. */
  toss?: { px: number; ms: number; dazeMs: number };
  /** While it stands there, lightning goes from it to one predator after another (Storm Buoy). */
  zap?: { px: number; everyMs: number; damage: number; stunMs: number };
  /** Rolls along the ground instead of flying, and grows (Rolling Snowball). */
  roll?: { speed: number; fromRadius: number; toRadius: number; growPx: number; damage: number; push: number };
  /** Lies there until someone steps close, or `lureMs` is up (Pufferfish Mine). */
  trip?: { px: number; fuseMs: number };
  /** Spines fly out all round when it bursts. */
  spines?: { count: number; damage: number; rangePx: number };
  /** While it stands there, bees go after whoever is near (Beehive). */
  bees?: { px: number; everyMs: number; damage: number; speed: number; lifetimeMs: number };
}

export type MortarLook = 'lantern' | 'pot' | 'vortex' | 'lavaball' | 'geyser' | 'buoy' | 'puffer' | 'hive';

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

/** How often fire hurts. */
export const BURN_TICK_MS = 400;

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
  leafBlades: {
    kind: 'bullet',
    name: 'Leaf Blades',
    short: 'Leaf',
    texture: 'leaf',
    fireIntervalMs: 230,
    bulletSpeed: 620,
    rangePx: 500,
    damage: 9, // two blades: both hit up close, or anything big
    pellets: 2,
    spreadDeg: 6,
    knockback: 0,
    stunMs: 0,
    pierce: 1,
  },
  glowBeam: {
    kind: 'bullet',
    name: 'Glow-worm Beam',
    short: 'Glow',
    texture: 'glowbolt',
    fireIntervalMs: 200,
    bulletSpeed: 900,
    rangePx: 540,
    damage: 12,
    pellets: 1,
    spreadDeg: 2,
    knockback: 0,
    stunMs: 0,
    chain: 2,
    chainRange: 150,
    chainMul: 0.5,
  },
  emberBlaster: {
    kind: 'bullet',
    name: 'Ember Blaster',
    short: 'Ember',
    texture: 'fireball',
    fireIntervalMs: 230,
    bulletSpeed: 600,
    rangePx: 520,
    damage: 12,
    pellets: 1,
    spreadDeg: 4,
    knockback: 0,
    stunMs: 0,
    burnDamage: 5,
    burnMs: 1600, // 20 more if it burns out; hitting again only keeps the fire going
  },
  mudPopper: {
    kind: 'bullet',
    name: 'Mud Popper',
    short: 'Mud',
    texture: 'mudball',
    fireIntervalMs: 270,
    bulletSpeed: 580,
    rangePx: 500,
    damage: 14,
    pellets: 1,
    spreadDeg: 4,
    knockback: 0,
    stunMs: 0,
    slowMul: 0.75, // sticky
    slowMs: 900,
    splashRadius: 80,
    splashMul: 0.6,
  },
  surgeCannon: {
    kind: 'bullet',
    name: 'Surge Cannon',
    short: 'Wave',
    texture: 'wave',
    fireIntervalMs: 400,
    bulletSpeed: 480,
    rangePx: 380,
    damage: 24,
    pellets: 1,
    spreadDeg: 2,
    knockback: 170, // carries the small ones along
    stunMs: 110,
    pierce: 3,
    hitRadius: 20,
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
  /** Glow-worm Caves, slot 2. */
  echo: {
    kind: 'bullet',
    name: 'Echo Blaster',
    short: 'Echo',
    texture: 'echo',
    fireIntervalMs: 650,
    bulletSpeed: 560,
    rangePx: 640, // bounces included
    damage: 13,
    pellets: 3,
    spreadDeg: 40,
    knockback: 300,
    stunMs: 200,
    pierce: 99, // sound goes through everyone
    bounces: 2,
    hitRadius: 15,
    startlePx: 420,
  },
  /** Glow-worm Caves, slot 3. */
  lantern: {
    kind: 'mortar',
    name: 'Glow-worm Lantern',
    short: 'Lantern',
    fireIntervalMs: 2800,
    minRangePx: 80,
    rangePx: 540,
    flightMs: 520,
    damage: 60,
    blastRadius: 125,
    look: 'lantern',
    lureMs: 2200,
    lurePx: 340,
  },
  /** The Swamp, slot 1. */
  blowgun: {
    kind: 'bullet',
    name: 'Blowgun',
    short: 'Dart',
    texture: 'dart',
    fireIntervalMs: 220,
    bulletSpeed: 780,
    rangePx: 560,
    damage: 9,
    pellets: 1,
    spreadDeg: 2,
    knockback: 0,
    stunMs: 0,
    burnDamage: 3, // for each dart in it...
    burnMs: 2600,
    venom: 3, // ...up to three
  },
  /** The Swamp, slot 2. */
  flaxWhip: {
    kind: 'bullet',
    name: 'Flax Whip',
    short: 'Whip',
    texture: 'whip',
    fireIntervalMs: 520,
    bulletSpeed: 950,
    rangePx: 185,
    damage: 13,
    pellets: 3,
    spreadDeg: 95,
    knockback: 430,
    stunMs: 220,
    pierce: 99,
    hitRadius: 32,
    parry: true,
  },
  /** The Swamp, slot 3. */
  mushroomPot: {
    kind: 'mortar',
    name: 'Mushroom Pot',
    short: 'Spores',
    fireIntervalMs: 2300,
    minRangePx: 80,
    rangePx: 540,
    flightMs: 540,
    damage: 24,
    blastRadius: 120,
    look: 'pot',
    cloud: { ms: 4200, everyMs: 420, damage: 7, slowMul: 0.55 },
  },
  /** The Desert, slot 1. */
  cactusGun: {
    kind: 'bullet',
    name: 'Cactus Gun',
    short: 'Cactus',
    texture: 'cactus',
    fireIntervalMs: 300,
    bulletSpeed: 580,
    rangePx: 430,
    damage: 15,
    pellets: 1,
    spreadDeg: 3,
    knockback: 0,
    stunMs: 0,
    shards: { count: 7, mul: 0.4, rangePx: 150 },
  },
  /** The Desert, slot 2. */
  sandBlast: {
    kind: 'bullet',
    name: 'Sand Blaster',
    short: 'Sand',
    texture: 'sandpuff',
    fireIntervalMs: 600,
    bulletSpeed: 560,
    rangePx: 250,
    damage: 8,
    pellets: 6,
    spreadDeg: 60,
    knockback: 360,
    stunMs: 200,
    slowMul: 0.5,
    slowMs: 1500,
    pierce: 2,
    hitRadius: 15,
    startlePx: 270, // blows buried vipers out of the sand
  },
  /** The Desert, slot 3. */
  sandVortex: {
    kind: 'mortar',
    name: 'Sand Vortex',
    short: 'Vortex',
    fireIntervalMs: 3000,
    minRangePx: 80,
    rangePx: 540,
    flightMs: 480,
    damage: 42,
    blastRadius: 120,
    look: 'vortex',
    lureMs: 2300,
    pull: { px: 230, speed: 175, everyMs: 460, damage: 4 },
  },
  /** The Volcano, slot 2. */
  flamethrower: {
    kind: 'bullet',
    name: 'Flamethrower',
    short: 'Flame',
    texture: 'flame',
    fireIntervalMs: 90,
    bulletSpeed: 430,
    rangePx: 215,
    damage: 4,
    pellets: 1,
    spreadDeg: 17,
    knockback: 0,
    stunMs: 0,
    slowMul: 0.7, // nobody runs into a fire
    slowMs: 350,
    pierce: 99,
    hitRadius: 17,
    burnDamage: 6,
    burnMs: 2000,
  },
  /** The Volcano, slot 3. */
  lavaBall: {
    kind: 'mortar',
    name: 'Lava Ball',
    short: 'Lava',
    fireIntervalMs: 2300,
    minRangePx: 80,
    rangePx: 540,
    flightMs: 560,
    damage: 34,
    blastRadius: 112,
    look: 'lavaball',
    cloud: { ms: 3800, everyMs: 400, damage: 8, slowMul: 0.8, look: 'lava' },
  },
  /** Geyser Fields, slot 2. */
  steamJet: {
    kind: 'bullet',
    name: 'Steam Jet',
    short: 'Steam',
    texture: 'steam',
    fireIntervalMs: 520,
    bulletSpeed: 640,
    rangePx: 240,
    damage: 9,
    pellets: 5,
    spreadDeg: 44,
    knockback: 560,
    stunMs: 280,
    pierce: 99,
    hitRadius: 18,
    recoilPx: 46,
  },
  /** Geyser Fields, slot 3. */
  pocketGeyser: {
    kind: 'mortar',
    name: 'Pocket Geyser',
    short: 'Geyser',
    fireIntervalMs: 3600, // three bursts each
    minRangePx: 80,
    rangePx: 540,
    flightMs: 520,
    damage: 22,
    blastRadius: 98,
    look: 'geyser',
    again: { times: 2, everyMs: 950 },
    toss: { px: 90, ms: 800, dazeMs: 700 },
  },
  /** Stormy Fiord, slot 2. */
  sparker: {
    kind: 'bullet',
    name: 'Sparker',
    short: 'Spark',
    texture: 'zap',
    fireIntervalMs: 470,
    bulletSpeed: 1150,
    rangePx: 265,
    damage: 13,
    pellets: 3,
    spreadDeg: 38,
    knockback: 90,
    stunMs: 330, // it jolts them to a stop
    hitRadius: 14,
    chain: 2,
    chainRange: 165,
    chainMul: 0.7,
  },
  /** Stormy Fiord, slot 3. */
  stormBuoy: {
    kind: 'mortar',
    name: 'Storm Buoy',
    short: 'Buoy',
    fireIntervalMs: 3100,
    minRangePx: 80,
    rangePx: 540,
    flightMs: 520,
    damage: 36,
    blastRadius: 115,
    look: 'buoy',
    lureMs: 2700,
    zap: { px: 235, everyMs: 380, damage: 17, stunMs: 420 },
  },
  /** Winter Alps, slot 2. */
  snowBlower: {
    kind: 'bullet',
    name: 'Snow Blower',
    short: 'Blower',
    texture: 'flurry',
    fireIntervalMs: 105,
    bulletSpeed: 500,
    rangePx: 240,
    damage: 7,
    pellets: 1,
    spreadDeg: 30,
    knockback: 0,
    stunMs: 0,
    pierce: 99,
    hitRadius: 19,
    slowMul: 0.45,
    slowMs: 900,
    freeze: { hits: 9, ms: 1500 },
  },
  /** Winter Alps, slot 3. */
  rollingSnowball: {
    kind: 'mortar',
    name: 'Rolling Snowball',
    short: 'Snowball',
    fireIntervalMs: 1900,
    minRangePx: 120,
    rangePx: 560,
    flightMs: 1000,
    damage: 36,
    blastRadius: 108,
    roll: { speed: 430, fromRadius: 15, toRadius: 42, growPx: 420, damage: 20, push: 330 },
  },
  /** The Coast, slot 2. */
  pincers: {
    kind: 'bullet',
    name: 'Pincers',
    short: 'Pincers',
    texture: 'pincers',
    fireIntervalMs: 620,
    bulletSpeed: 820,
    rangePx: 150,
    damage: 20,
    pellets: 2, // both claws, up close
    spreadDeg: 30,
    knockback: 120,
    stunMs: 240,
    pierce: 99,
    hitRadius: 25,
    crack: true,
  },
  /** The Coast, slot 3. */
  pufferMine: {
    kind: 'mortar',
    name: 'Pufferfish Mine',
    short: 'Puffer',
    fireIntervalMs: 1900,
    minRangePx: 60,
    rangePx: 540,
    flightMs: 500,
    damage: 38,
    blastRadius: 105,
    look: 'puffer',
    lureMs: 7000,
    trip: { px: 84, fuseMs: 360 },
    spines: { count: 14, damage: 13, rangePx: 250 },
  },
  /** Autumn Forest, slot 2. */
  leafWhirl: {
    kind: 'bullet',
    name: 'Leaf Whirl',
    short: 'Whirl',
    texture: 'leafwhirl',
    fireIntervalMs: 940,
    bulletSpeed: 330,
    rangePx: 400,
    damage: 15,
    pellets: 1,
    spreadDeg: 2,
    knockback: 210, // takes the small ones along
    stunMs: 200,
    pierce: 99,
    hitRadius: 36,
    parry: true,
    dizzyMs: 520,
    rehitMs: 260,
  },
  /** Autumn Forest, slot 3. */
  beehive: {
    kind: 'mortar',
    name: 'Beehive',
    short: 'Hive',
    fireIntervalMs: 2900,
    minRangePx: 80,
    rangePx: 540,
    flightMs: 520,
    damage: 26,
    blastRadius: 100,
    look: 'hive',
    lureMs: 3400,
    bees: { px: 330, everyMs: 340, damage: 13, speed: 330, lifetimeMs: 2400 },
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

export type EnemyKind = 'rat' | 'cat' | 'possum' | 'dog' | 'boar' | 'stoat' | 'matriarch' | 'hedgehog' | 'bighog' | 'stag' | 'whitepossum' | 'goat' | 'ferret' | 'wallaby' | 'skitter' | 'spider' | 'centipede' | 'leech' | 'lizard' | 'basilisk' | 'croc' | 'rattler' | 'viper' | 'scorpion' | 'cobra' | 'salamander' | 'beetle' | 'toad' | 'dartfrog' | 'eel' | 'otter' | 'hare' | 'tahr' | 'crab' | 'octopus' | 'jellyfish' | 'wasp' | 'weasel';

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
  skitter: {
    kind: 'skitter',
    name: 'Skitter',
    maxHealth: 9,
    speed: 150, // on average: it moves in hops (see SKITTER)
    radius: 10,
    contactDamage: 4,
    contactIntervalMs: 700,
    score: 8,
    knockbackTaken: 1,
  },
  spider: {
    kind: 'spider',
    name: 'Ambush Spider',
    maxHealth: 45,
    speed: 125, // on the ground; along the ceiling: SPIDER.ceilingSpeed
    radius: 17,
    contactDamage: 7,
    contactIntervalMs: 800,
    score: 40,
    knockbackTaken: 0.6,
  },
  centipede: {
    kind: 'centipede',
    name: 'Centipede',
    maxHealth: 28, // the head's; each piece behind it has CENTIPEDE.pieceHealth
    speed: 150,
    radius: 13,
    contactDamage: 9, // its lunge hits harder: see CENTIPEDE.lungeDamage
    contactIntervalMs: 800,
    score: 40,
    knockbackTaken: 0.35,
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
  stag: {
    kind: 'stag',
    name: 'The Stag',
    maxHealth: 640, // times the wave's health multiplier: 1600 on wave 10
    speed: 110,
    radius: 28,
    contactDamage: 10, // its rush hits harder: see STAG.rushDamage
    contactIntervalMs: 900,
    score: 800,
    knockbackTaken: 0,
  },
  whitepossum: {
    kind: 'whitepossum',
    name: 'White Possum',
    maxHealth: 470, // 1410 on wave 15
    speed: 95,
    radius: 28,
    contactDamage: 10,
    contactIntervalMs: 900,
    score: 1000,
    knockbackTaken: 0,
  },
  goat: {
    kind: 'goat',
    name: 'The Goat',
    maxHealth: 500, // 1500 on wave 15
    speed: 100,
    radius: 30,
    contactDamage: 12, // its ram hits harder: see GOAT.ramDamage
    contactIntervalMs: 900,
    score: 1000,
    knockbackTaken: 0,
  },
  ferret: {
    kind: 'ferret',
    name: 'The Ferret',
    maxHealth: 620, // 1550 on wave 10
    speed: 120,
    radius: 26,
    contactDamage: 10, // its dashes hit harder: see FERRET.dashDamage
    contactIntervalMs: 900,
    score: 800,
    knockbackTaken: 0,
  },
  wallaby: {
    kind: 'wallaby',
    name: 'Furious Wallaby',
    maxHealth: 490, // 1470 on wave 15
    speed: 105,
    radius: 29,
    contactDamage: 10,
    contactIntervalMs: 900,
    score: 1000,
    knockbackTaken: 0,
  },
  matriarch: {
    kind: 'matriarch',
    name: 'Stoat Warlord',
    maxHealth: 650, // times the wave's health multiplier: 1625 on wave 10
    speed: 115, // between attacks; its lunges and tunnelling are much faster
    radius: 24,
    contactDamage: 10,
    contactIntervalMs: 900,
    score: 800,
    knockbackTaken: 0,
  },
  leech: {
    kind: 'leech',
    name: 'Leech',
    maxHealth: 16,
    speed: 145,
    radius: 10,
    contactDamage: 5,
    contactIntervalMs: 800,
    score: 8,
    knockbackTaken: 1,
  },
  lizard: {
    kind: 'lizard',
    name: 'Monitor Lizard',
    maxHealth: 105,
    speed: 125,
    radius: 18,
    contactDamage: 9,
    contactIntervalMs: 800,
    score: 45,
    knockbackTaken: 0.35,
  },
  basilisk: {
    kind: 'basilisk',
    name: 'Basilisk',
    maxHealth: 48,
    speed: 185,
    radius: 14,
    contactDamage: 6,
    contactIntervalMs: 800,
    score: 35,
    knockbackTaken: 0.8,
  },
  croc: {
    kind: 'croc',
    name: 'Old Crocodile',
    maxHealth: 660,
    speed: 100,
    radius: 30,
    contactDamage: 12,
    contactIntervalMs: 900,
    score: 800,
    knockbackTaken: 0,
  },
  rattler: {
    kind: 'rattler',
    name: 'Rattlesnake',
    maxHealth: 55,
    speed: 115,
    radius: 15,
    contactDamage: 8,
    contactIntervalMs: 800,
    score: 35,
    knockbackTaken: 0.6,
  },
  viper: {
    kind: 'viper',
    name: 'Sand Viper',
    maxHealth: 40,
    speed: 150,
    radius: 14,
    contactDamage: 7,
    contactIntervalMs: 800,
    score: 35,
    knockbackTaken: 0.7,
  },
  scorpion: {
    kind: 'scorpion',
    name: 'Scorpion',
    maxHealth: 105,
    speed: 80,
    radius: 21,
    contactDamage: 10,
    contactIntervalMs: 800,
    score: 50,
    knockbackTaken: 0.2,
  },
  cobra: {
    kind: 'cobra',
    name: 'King Cobra',
    maxHealth: 490,
    speed: 115,
    radius: 28,
    contactDamage: 11,
    contactIntervalMs: 900,
    score: 1000,
    knockbackTaken: 0,
  },
  salamander: {
    kind: 'salamander',
    name: 'Fire Salamander',
    maxHealth: 74,
    speed: 110,
    radius: 18,
    contactDamage: 9,
    contactIntervalMs: 800,
    score: 45,
    knockbackTaken: 0.4,
  },
  beetle: {
    kind: 'beetle',
    name: 'Bombardier Beetle',
    maxHealth: 62,
    speed: 92,
    radius: 18,
    contactDamage: 8,
    contactIntervalMs: 800,
    score: 40,
    knockbackTaken: 0.35,
  },
  toad: {
    kind: 'toad',
    name: 'Mud Toad',
    maxHealth: 110,
    speed: 120,
    radius: 20,
    contactDamage: 10,
    contactIntervalMs: 800,
    score: 45,
    knockbackTaken: 0.35,
  },
  dartfrog: {
    kind: 'dartfrog',
    name: 'Dart Frog',
    maxHealth: 15,
    speed: 150,
    radius: 11,
    contactDamage: 6,
    contactIntervalMs: 700,
    score: 10,
    knockbackTaken: 1,
  },
  eel: {
    kind: 'eel',
    name: 'Electric Eel',
    maxHealth: 68,
    speed: 105,
    radius: 17,
    contactDamage: 7,
    contactIntervalMs: 800,
    score: 45,
    knockbackTaken: 0.4,
  },
  otter: {
    kind: 'otter',
    name: 'Giant Otter',
    maxHealth: 52,
    speed: 170,
    radius: 15,
    contactDamage: 8,
    contactIntervalMs: 700,
    score: 35,
    knockbackTaken: 0.7,
  },
  hare: {
    kind: 'hare',
    name: 'Snow Hare',
    maxHealth: 36,
    speed: 205,
    radius: 13,
    contactDamage: 6,
    contactIntervalMs: 700,
    score: 20,
    knockbackTaken: 1,
  },
  tahr: {
    kind: 'tahr',
    name: 'Tahr',
    maxHealth: 118,
    speed: 92,
    radius: 22,
    contactDamage: 10,
    contactIntervalMs: 800,
    score: 50,
    knockbackTaken: 0.2,
  },
  crab: {
    kind: 'crab',
    name: 'Shore Crab',
    maxHealth: 84,
    speed: 165,
    radius: 19,
    contactDamage: 11,
    contactIntervalMs: 800,
    score: 40,
    knockbackTaken: 0.5,
  },
  octopus: {
    kind: 'octopus',
    name: 'Octopus',
    maxHealth: 84,
    speed: 88,
    radius: 18,
    contactDamage: 11,
    contactIntervalMs: 800,
    score: 45,
    knockbackTaken: 0.4,
  },
  jellyfish: {
    kind: 'jellyfish',
    name: 'Jellyfish',
    maxHealth: 30,
    speed: 88,
    radius: 14,
    contactDamage: 0,
    contactIntervalMs: 900,
    score: 12,
    knockbackTaken: 0.8,
  },
  wasp: {
    kind: 'wasp',
    name: 'Wasp',
    maxHealth: 16,
    speed: 200,
    radius: 11,
    contactDamage: 0,
    contactIntervalMs: 800,
    score: 10,
    knockbackTaken: 1,
  },
  weasel: {
    kind: 'weasel',
    name: 'Weasel',
    maxHealth: 54,
    speed: 185,
    radius: 13,
    contactDamage: 7,
    contactIntervalMs: 700,
    score: 30,
    knockbackTaken: 0.9,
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

/** Glow-worm Caves: hops along in packs, and is shy of the lantern mushrooms. */
export const SKITTER = {
  hopMs: 250,
  restMs: [150, 330] as [number, number],
  hopSpeedMul: 2,
  wander: 0.45, // radians either side of the way it means to go
  edgePx: 26, // waits this far outside a pool of light the kiwi stands in...
  nerveMs: 3600, // ...until it has plucked up the courage...
  boldMs: 2600, // ...and then goes in for this long
  packBonus: 3, // more to a pack than others bring
};

/** Glow-worm Caves: drops from the ceiling, spits webs, climbs back up. */
export const SPIDER = {
  ceilingSpeed: 215,
  trackMs: 2200, // creeps along above the kiwi at most this long once it is near
  nearPx: 260,
  dropWarnMs: 900,
  dropRadius: 62,
  dropDamage: 9,
  dropMs: 240,
  settleMs: 550, // finds its feet after a drop
  startledDazeMs: 1500, // when shaken off the ceiling instead
  groundMs: [8000, 11000] as [number, number],
  climbWarnMs: 600, // crouches first: a last chance to hit it
  climbMs: 480,
  minRange: 210,
  maxRange: 340,
  strafeSpeedMul: 0.6,
  strafeFlipMs: 1500,
  webRange: 450,
  webEveryMs: 2500,
  webWindupMs: 480,
  webSpeed: 330,
  webShotRange: 540,
  webDamage: 5,
  webSlowMul: 0.5, // the kiwi walks at this share of its speed...
  webSlowMs: 1800, // ...for this long, or until it dodges
};

/** Glow-worm Caves: a chain of pieces. Shoot out the middle and the back half goes its own way. */
export const CENTIPEDE = {
  pieces: 6, // behind the head, the tail included
  pieceHealth: 17,
  pieceDamage: 5,
  pieceScore: 8,
  gapPx: 23,
  turnRate: 3.4, // radians per second: it can't turn on the spot
  weave: 0.55,
  weaveMs: 900,
  circlePx: 210, // runs rings round the kiwi at this distance...
  circleMs: [1300, 2600] as [number, number], // ...before it strikes
  warnMs: 550,
  lungeSpeed: 500,
  lungeMs: 720,
  lungeDamage: 14,
  recoverMs: 800,
  shortSpeedMul: 0.35, // how much faster the last piece is than a whole one
};

export type MatriarchAttack = 'burrow' | 'lunge' | 'pack';

/** The Stoat Warlord, boss of the Winter Alps. */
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
  surfaceDazeMs: 1200, // after bursting out it is dazed...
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

/** The Swamp: comes out of the bog in packs, latches on and has to be shaken off with a dodge. */
export const LEECH = {
  emergeMs: 900,
  inchMs: 420, // stretches, then pulls its tail in
  gripMs: 3600, // lets go by itself after this
  gripSlow: 0.86, // each one hanging on slows the kiwi to this share
  maxGrips: 4,
  shakenPx: 85, // flung this far by a dodge...
  shakenMs: 1100, // ...and needs this long to come to
  againMs: 1500,
};

/** The Swamp: sprints in, then sweeps its tail all round. */
export const LIZARD = {
  sprintMul: 1.75,
  sprintMs: 900,
  walkMs: [900, 1700] as [number, number],
  sweepRange: 92, // close enough to try
  sweepRadius: 112,
  sweepWarnMs: 620,
  sweepDamage: 14,
  sweepPushPx: 110, // the kiwi, if it is caught
  tiredMs: 850,
  againMs: 1900,
};

/** The Swamp: runs across water, stops to spit, and is gone again. */
export const BASILISK = {
  nearPx: 210,
  farPx: 370,
  runMs: [700, 1200] as [number, number],
  spitRange: 470,
  spitWarnMs: 480,
  spitCount: 3,
  spitArcDeg: 34,
  spitSpeed: 300,
  spitShotRange: 540,
  spitDamage: 8,
  restMs: 650,
  hopBackPx: 130,
};

export type CrocAttack = 'dive' | 'sweep' | 'snap' | 'call';

/** The Old Crocodile, boss of the Swamp. */
export const CROC = {
  roamMs: 1300,
  windupMs: { dive: 500, sweep: 750, snap: 650, call: 600 } satisfies Record<CrocAttack, number>,
  actCapMs: { dive: 5200, sweep: 260, snap: 4200, call: 120 } satisfies Record<CrocAttack, number>,
  recoverMs: { dive: 700, sweep: 600, snap: 700, call: 500 } satisfies Record<CrocAttack, number>,
  summonAttack: 'call' as CrocAttack,
  summonCooldownMs: 9000,
  enrageAt: 0.4,
  enrageWindupMul: 0.7,
  enrageRecoverMul: 0.7,
  enrageSpeedMul: 1.25,

  // Dive: sinks into the mud, a wake comes for the kiwi, and it breaches on the red circle.
  wakeSpeed: 250,
  wakeMs: 2600,
  breachWarnMs: 650,
  breachRadius: 125,
  breachDamage: 20,
  breachDazeMs: 1500, // belly flop...
  breachDazeDamageMul: 1.5, // ...and it takes extra damage
  // Sweep: the tail, all the way round; mud flies off it.
  sweepRadius: 185,
  sweepDamage: 17,
  mudBalls: 10,
  mudSpeed: 240,
  mudRange: 520,
  mudDamage: 7,
  // Snap: jaws first, twice; biting into a tree or a log, it is stuck.
  snaps: 2,
  enrageSnaps: 3,
  snapAimMs: 460,
  snapSpeed: 590,
  snapPastPx: 140,
  snapMaxPx: 520,
  snapDamage: 21,
  stuckMs: 2200,
  stuckDamageMul: 1.5,
  sweepMaxRange: 230,
  callCount: 5,
  enrageCallCount: 7,
  maxLeechesForCall: 6,
  dazeTaken: 0.35,
};

/** The Desert: closes in, coils up with a rattle, and strikes in a line. */
export const RATTLER = {
  slither: 0.6, // radians to either side as it winds along
  slitherMs: 640,
  coilRange: 235,
  coilMs: 780, // the rattle: get off the line
  strikeSpeed: 780,
  strikePastPx: 70,
  strikeMaxPx: 300,
  strikeDamage: 15,
  strikeCapMs: 700,
  tiredMs: 900, // stretched out, wide open
  againMs: 1500,
};

/** The Desert: under the sand until it bursts out from below. */
export const VIPER = {
  digSpeed: 165,
  trackMs: 6500,
  nearPx: 26,
  warnMs: 700,
  radius: 66,
  damage: 12,
  dazedMs: 1400, // blown out of the sand
  groundMs: [4200, 6200] as [number, number],
  settleMs: 700, // after bursting out
  sidewind: 0.9, // radians off the straight way to the kiwi
  sidewindMs: 1100,
  digWarnMs: 700, // wriggles in: a last chance to hit it
};

/** The Desert: claws up front, a sting that reaches over them. */
export const SCORPION = {
  frontArcDeg: 60, // shots from within ±60° of its face...
  frontMul: 0.25, // ...lose most of their damage
  turnDegPerSec: 105,
  stingRange: 175,
  stingWarnMs: 800,
  stingRadius: 58,
  stingDamage: 17,
  stuckMs: 1300, // pulls its sting out: the claws are down
  againMs: 1700,
};

/** The Volcano: takes its time, then breathes fire, sweeping it after the kiwi. */
export const SALAMANDER = {
  nearPx: 170,
  breathRange: 205, // close enough to try
  inhaleMs: 700, // throat glowing: get out from in front of it
  breathMs: 1300,
  everyMs: 85,
  spreadDeg: 15,
  turnDegPerSec: 50, // slower than the kiwi can run round it
  flameSpeed: 330,
  flameRange: 235,
  flameDamage: 5,
  tiredMs: 1200, // coughs smoke
  againMs: 1500,
};

/** The Volcano: turns its back on you, and that is the dangerous end. Goes off like a firework when beaten. */
export const BEETLE = {
  sprayRange: 250,
  turnMs: 720, // about to spray
  puffs: 3,
  puffEveryMs: 260,
  puffShots: 5,
  puffArcDeg: 50,
  puffSpeed: 330,
  puffRange: 290,
  puffDamage: 5,
  scootPx: 16, // each puff pushes it along
  restMs: 700,
  againMs: 2300,
  popMs: 750, // from its end to the bang
  popRadius: 88,
  popDamage: 11,
  popEnemyDamage: 45,
};

/** Geyser Fields: hops up, catches the kiwi with its tongue, or lands on it. */
export const TOAD = {
  hopMs: 380,
  hopPx: 95,
  restMs: [260, 520] as [number, number],
  tongueRange: 270,
  tongueMinPx: 95,
  aimMs: 560,
  tongueMs: 170, // out; the same back
  tongueWidth: 26,
  tongueDamage: 9,
  pullPx: 150,
  flopWarnMs: 760, // in the air
  flopRadius: 78,
  flopDamage: 14,
  tiredMs: 900,
  againMs: 1500,
};

/** Geyser Fields: a troop that leaps over everything, shots included. */
export const DARTFROG = {
  hopMs: 240,
  hopPx: 58,
  sitMs: [180, 420] as [number, number],
  leapRange: 250,
  leapMs: 560, // out of reach in the air
  leapWaitMs: 340, // tenses up first
  leapPastPx: 40,
  daze: 520, // sits where it landed: now!
  againMs: [1400, 2800] as [number, number],
};

/** Stormy Fiord: goes from puddle to puddle, and gives off a shock all round. */
export const EEL = {
  wind: 0.55,
  windMs: 700,
  shockRange: 118,
  shockWarnMs: 780,
  shockRadius: 122,
  chargedMul: 1.35, // struck by lightning: a wider one
  shockDamage: 11,
  numbMul: 0.55, // the kiwi walks at this share of its speed...
  numbMs: 900, // ...for this long
  spentMs: 1300, // nothing left in it
  againMs: 2000,
  diveEveryMs: 5200,
  dipPx: 210, // goes for a puddle this close, if another one is nearer the kiwi
  dipMs: 420,
  underMs: 500, // on its way
  surfaceWarnMs: 850,
};

/** Stormy Fiord: slides past on its belly, jumps up and throws a stone. */
export const OTTER = {
  slideRange: 330,
  aimMs: 430,
  slideSpeed: 590,
  slidePastPx: 190,
  slideMaxPx: 560,
  slideDamage: 10,
  bounces: 2, // off trees and rocks
  upMs: 420, // on its hind legs, stone in its paws
  stoneSpeed: 380,
  stoneRange: 520,
  stoneDamage: 8,
  restMs: 750,
  againMs: [900, 1700] as [number, number],
};

/** Winter Alps: zigzags about at a distance, turns its back and kicks snowballs, or lies down and is gone. */
export const HARE = {
  hopMs: 230,
  zigzag: 0.85, // radians to either side
  zigMs: [280, 620] as [number, number],
  nearPx: 210, // keeps this far off...
  farPx: 320, // ...and no further
  kickRange: 390,
  turnMs: 520, // its back to you: here it comes
  balls: 3,
  arcDeg: 30,
  ballSpeed: 360,
  ballRange: 460,
  ballDamage: 5,
  numbMul: 0.62, // the kiwi walks at this share of its speed...
  numbMs: 900, // ...for this long
  kickRestMs: 520,
  lieChance: 0.55,
  lieMs: [900, 1700] as [number, number],
  againMs: [1300, 2400] as [number, number],
};

/** A snowball that rolls along the ground, whoever set it off. */
export const TAHR = {
  ballRange: 430,
  ballMinPx: 150,
  pawMs: 820, // pawing the snow: step off the line
  ballSpeed: 285,
  ballFrom: 13,
  ballTo: 36,
  ballGrowPx: 330,
  ballFar: 640,
  ballHealth: 42, // shoot it apart
  ballDamage: 13,
  ballShove: 120,
  ballEnemyDamage: 30, // it doesn't care who is in the way
  ballEnemyDazeMs: 900,
  hornRange: 130,
  rearMs: 560, // up on its hind legs
  buttSpeed: 460,
  buttPx: 165,
  buttDamage: 14,
  buttShove: 170,
  restMs: 950,
  againMs: 1900,
};

/** The Coast: sideways round the kiwi, claws up, and in. On its back it is helpless. */
export const CRAB = {
  circlePx: 230,
  shell: 0.42, // of the damage gets through...
  bellyMul: 1.7, // ...unless it lies on its back
  flipMs: 1900,
  flipPush: 260, // knocked harder than this, it goes over
  pinchRange: 260,
  raiseMs: 580,
  dashSpeed: 570,
  dashPastPx: 45,
  pinchDamage: 15,
  holdMul: 0.12, // it doesn't let go...
  holdMs: 850, // ...for this long, unless the kiwi dodges
  restMs: 620,
  againMs: 1300,
};

/** The Coast: hard to see, throws ink, and leaves in a cloud of it when it is hurt. */
export const OCTOPUS = {
  inkRange: 370,
  aimMs: 640, // shows its colours
  inkMs: 720, // in the air
  lead: 0.5, // throws at where the kiwi will be by half the way
  inkRadius: 78,
  inkDamage: 13,
  puddleMs: 3600,
  puddleSlow: 0.5,
  restMs: 900,
  againMs: 1100,
  jetBelow: 0.55, // of its health: off it goes, once
  jetSpeed: 470,
  jetMs: 620,
  swimMul: 1.5, // in the tide, where others wade
};

/** The Coast: a drifting group. Don't touch, above all not while it glows. */
export const JELLYFISH = {
  driftMs: 1500,
  warnMs: 420, // lights up
  litMs: 1000,
  stingPx: 38, // beyond the kiwi itself
  stingDamage: 10,
  numbMul: 0.6,
  numbMs: 800,
  sway: 0.45,
};

/** Autumn Forest: a swarm circles overhead, and one after another comes down. */
export const WASP = {
  orbitPx: [150, 225] as [number, number],
  aimMs: 420,
  diveRange: 290,
  diveSpeed: 540,
  divePastPx: 80,
  diveDamage: 8,
  againMs: [1200, 3000] as [number, number],
};

/** Autumn Forest: dances until you don't know where to look, then bites three times. Steps aside when shot at. */
export const WEASEL = {
  danceRange: 205,
  danceMs: 820,
  danceSpeed: 90,
  bites: 3,
  biteMs: 230,
  bitePx: 128,
  biteGapMs: 170,
  biteDamage: 11,
  restMs: 750,
  againMs: [700, 1400] as [number, number],
  dodgePx: 120, // a shot this close, coming its way
  dodgeMs: 270,
  dodgeSpeed: 430,
  dodgeEveryMs: 2300,
  hideBelow: 0.5, // of its health: into the nearest pile of leaves, once
  hidePx: 420,
};

export type CobraAttack = 'spit' | 'strike' | 'circle' | 'call';

/** The King Cobra, boss of the Desert. */
export const COBRA = {
  roamMs: 1200,
  windupMs: { spit: 600, strike: 500, circle: 450, call: 650 } satisfies Record<CobraAttack, number>,
  actCapMs: { spit: 2600, strike: 6500, circle: 3200, call: 120 } satisfies Record<CobraAttack, number>,
  recoverMs: { spit: 600, strike: 600, circle: 600, call: 500 } satisfies Record<CobraAttack, number>,
  summonAttack: 'call' as CobraAttack,
  summonCooldownMs: 9500,
  enrageAt: 0.4,
  enrageWindupMul: 0.75,
  enrageRecoverMul: 0.7,
  enrageSpeedMul: 1.25,

  // Spit: fans of venom; the gaps move from one to the next.
  volleys: 3,
  enrageVolleys: 4,
  spitEveryMs: 560,
  drops: 7,
  spitArcDeg: 92,
  spitSpeed: 260,
  spitRange: 640,
  spitDamage: 8,
  // Strike: rears over a red circle, and is there.
  strikes: 3,
  enrageStrikes: 4,
  strikeWarnMs: 640,
  strikeReachPx: 430,
  strikeMs: 170,
  strikeRadius: 82,
  strikeDamage: 17,
  dazeMs: 1600, // nose in the sand after the last one...
  dazeDamageMul: 1.5, // ...and it takes extra damage
  // Circle: runs a ring round the kiwi and spits inward.
  circlePx: 265,
  circleSpeed: 470,
  circleMs: 2700,
  circleSpitMs: 430,
  callCount: 2,
  enrageCallCount: 3,
  maxVipersForCall: 3,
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

export type StagAttack = 'rush' | 'gale' | 'bellow';

/** The Stag, boss of the Autumn Forest. */
export const STAG = {
  roamMs: 1300,
  windupMs: { rush: 500, gale: 650, bellow: 650 } satisfies Record<StagAttack, number>,
  actCapMs: { rush: 6000, gale: 2000, bellow: 120 } satisfies Record<StagAttack, number>,
  recoverMs: { rush: 700, gale: 600, bellow: 500 } satisfies Record<StagAttack, number>,
  summonAttack: 'bellow' as StagAttack,
  summonCooldownMs: 9000,
  enrageAt: 0.4,
  enrageWindupMul: 0.7,
  enrageRecoverMul: 0.7,
  enrageSpeedMul: 1.25,

  // Rush: straight runs with the head down, one after another, each aimed anew.
  rushes: 2,
  enrageRushes: 3,
  rushAimMs: 480,
  rushSpeed: 600,
  rushPastPx: 200, // this far beyond where the kiwi was...
  rushMaxPx: 640, // ...but no further than this
  rushDamage: 20,
  stuckMs: 2200, // running into a tree: its antlers stick...
  stuckDamageMul: 1.5, // ...and it takes extra damage meanwhile
  // Gale: fans of leaves blown at the kiwi. The gaps move from one to the next.
  galeEveryMs: 480,
  galeLeaves: 7,
  galeArcDeg: 100,
  galeSpeed: 270,
  galeRange: 640,
  galeDamage: 8,
  // Bellow: rats come running, and hide in the leaves.
  callCount: 4,
  enrageCallCount: 6,
  maxRatsForCall: 7,
  dazeTaken: 0.35,
};

export type WhitePossumAttack = 'ceiling' | 'spores' | 'screech';

/** The White Possum, boss of the Glow-worm Caves. */
export const WHITE_POSSUM = {
  roamMs: 1300,
  windupMs: { ceiling: 550, spores: 600, screech: 650 } satisfies Record<WhitePossumAttack, number>,
  actCapMs: { ceiling: 6500, spores: 1700, screech: 120 } satisfies Record<WhitePossumAttack, number>,
  recoverMs: { ceiling: 700, spores: 600, screech: 500 } satisfies Record<WhitePossumAttack, number>,
  summonAttack: 'screech' as WhitePossumAttack,
  summonCooldownMs: 10000,
  enrageAt: 0.4,
  enrageWindupMul: 0.7,
  enrageRecoverMul: 0.7,
  enrageSpeedMul: 1.25,

  // Ceiling: out of reach up there, it knocks stones loose over the kiwi, then drops down itself.
  climbMs: 450,
  crawlSpeed: 190,
  crawlMs: 2700,
  stoneEveryMs: 650,
  dropWarnMs: 750,
  dropRadius: 120,
  dropDamage: 20,
  dropDazeMs: 1700, // dizzy after landing...
  dropDazeDamageMul: 1.5, // ...and takes extra damage
  // Spores: rings of glowing spores with room to slip through.
  sporeEveryMs: 620,
  sporeCount: 12,
  sporeSpeed: 215,
  sporeRange: 620,
  sporeDamage: 8,
  // Screech: calls possums, and the lights shrink back for a moment.
  callCount: 2,
  enrageCallCount: 3,
  maxPossumsForCall: 4,
  dimMs: 3500,
  dazeTaken: 0.35,
};

export type GoatAttack = 'ram' | 'leap' | 'quake';

/** The Goat, boss of the Volcano. */
export const GOAT = {
  roamMs: 1200,
  windupMs: { ram: 750, leap: 550, quake: 700 } satisfies Record<GoatAttack, number>,
  actCapMs: { ram: 1800, leap: 1200, quake: 200 } satisfies Record<GoatAttack, number>,
  recoverMs: { ram: 600, leap: 500, quake: 600 } satisfies Record<GoatAttack, number>,
  summonAttack: 'quake' as GoatAttack,
  summonCooldownMs: 5500,
  enrageAt: 0.4,
  enrageWindupMul: 0.75,
  enrageRecoverMul: 0.7,
  enrageSpeedMul: 1.25,

  ramSpeed: 610,
  ramPastPx: 240,
  ramMaxPx: 780,
  ramDamage: 22,
  stunMs: 2200, // ramming a rock or a tree...
  stunDamageMul: 1.5,
  leapMs: 950, // time in the air: how long the red circle warns (Difficulty.warn scales it)
  leapMaxPx: 560,
  leapRadius: 130,
  leapDamage: 20,
  leapDazeMs: 1000, // it lands hard
  quakeRocks: 5,
  enrageQuakeRocks: 8,
  dazeTaken: 0.35,
};

export type FerretAttack = 'vent' | 'dash' | 'summon';

/** The Ferret, boss of the Geyser Fields. */
export const FERRET = {
  roamMs: 1300,
  windupMs: { vent: 450, dash: 400, summon: 600 } satisfies Record<FerretAttack, number>,
  actCapMs: { vent: 6000, dash: 4000, summon: 120 } satisfies Record<FerretAttack, number>,
  recoverMs: { vent: 600, dash: 700, summon: 500 } satisfies Record<FerretAttack, number>,
  summonAttack: 'summon' as FerretAttack,
  summonCooldownMs: 9000,
  enrageAt: 0.4,
  enrageWindupMul: 0.7,
  enrageRecoverMul: 0.7,
  enrageSpeedMul: 1.25,

  // Vent: dives into the nearest geyser. A few around the kiwi start to bubble, and it shoots out of one of them.
  diveMs: 520,
  decoys: 3,
  enrageDecoys: 4,
  bubbleMs: 1350, // Difficulty.warn scales it
  flyPx: 230, // out of the geyser, toward the kiwi
  flyMs: 720,
  landRadius: 85,
  landDamage: 14,
  landDazeMs: 1700, // it lands on its nose...
  landDazeDamageMul: 1.5, // ...and takes extra damage meanwhile
  // Dash: a zigzag, never quite where it looks.
  dashes: 4,
  enrageDashes: 6,
  dashAimMs: 230,
  dashSpeed: 640,
  dashPx: 215,
  dashSwerve: 0.55, // radians off the straight line, left and right in turn; the last one is straight
  dashDamage: 15,
  callCount: 3,
  enrageCallCount: 5,
  maxRatsForCall: 7,
  dazeTaken: 0.35,
};

export type WallabyAttack = 'bound' | 'wave' | 'storm';

/** The Furious Wallaby, boss of the Stormy Fiord. */
export const WALLABY = {
  roamMs: 1250,
  windupMs: { bound: 450, wave: 700, storm: 700 } satisfies Record<WallabyAttack, number>,
  actCapMs: { bound: 7000, wave: 3500, storm: 200 } satisfies Record<WallabyAttack, number>,
  recoverMs: { bound: 600, wave: 600, storm: 600 } satisfies Record<WallabyAttack, number>,
  summonAttack: 'storm' as WallabyAttack,
  summonCooldownMs: 6000,
  enrageAt: 0.4,
  enrageWindupMul: 0.75,
  enrageRecoverMul: 0.7,
  enrageSpeedMul: 1.25,

  // Bound: hop after hop, each onto its own red circle.
  hops: 3,
  enrageHops: 4,
  hopMs: 760, // Difficulty.warn scales it
  hopRestMs: 200,
  hopMaxPx: 380,
  hopRadius: 88,
  hopDamage: 15,
  hopDazeMs: 1000, // out of breath after the last one
  // Wave: slams the ground, and rings of water roll out. Each has gaps, in other places than the last.
  rings: 2,
  enrageRings: 3,
  ringEveryMs: 800,
  ringGaps: 3,
  ringGap: 0.8, // radians
  ringWidth: 30,
  ringSpeed: 240,
  ringRange: 520,
  ringDamage: 12,
  tiredMs: 1700,
  tiredDamageMul: 1.5,
  // Storm: drums with its feet until the sky answers.
  bolts: 4,
  enrageBolts: 6,
  dazeTaken: 0.35,
};

/** A boss caught by the map itself, a geyser or lightning: open to extra damage for a moment. */
export const SHOCK = { ms: 1700, damageMul: 1.5, againMs: 6500 };

/** Geyser map: vents that erupt in turn like clockwork, and pools you wade through. */
export const GEYSERS = {
  vents: 10,
  radius: 62,
  cycleMs: 8000, // each vent, from one eruption to the next
  warnMs: 1400, // it bubbles first (Difficulty.warn scales it)
  hotMs: 900,
  coolMs: 700,
  damage: 7,
  enemyDamage: 30,
  // Everyone it catches goes flying.
  flightMs: 950,
  throwPx: [80, 150] as [number, number],
  ridePx: 460, // dart frogs come down by the kiwi, if it is no further off than this
  dazeMs: 1300,
  kiwiThrowPx: 180,
  kiwiFlightMs: 800,
  hotPools: 6,
  mudPools: 6,
  poolSpeedMul: 0.62,
};

/** Swamp map: deep bog that slows everyone not born in it, and that leeches come out of. */
export const SWAMP = {
  bogs: 11,
  minRadius: 62,
  maxRadius: 118,
  speedMul: 0.55,
  leechPx: 900, // leeches come out of a bog this close to the kiwi, if there is one...
  leechFromKiwi: 190, // ...but not right beside it
};

/** Desert map: quicksand that drags you in, and sandstorms that push everyone about. */
export const DESERT = {
  sinks: 8,
  minRadius: 66,
  maxRadius: 104,
  speedMul: 0.62,
  dragSpeed: 62, // px/s toward the middle
  storm: { firstMs: 16000, everyMs: 27000, warnMs: 2600, blowMs: 7500, fadeMs: 1200, push: 62 },
};

/** Autumn map: piles of leaves that predators hide in. */
export const AUTUMN = {
  piles: 15,
  pileRadius: 46,
  hideChance: 0.4, // of the predators arriving, while there is a pile to hide in
  weaselHideChance: 0.75, // they know the forest best
  minHideFromKiwi: 240,
  noticePx: 160, // it stirs when the kiwi comes this close...
  stirMs: 650, // ...and jumps out after this (Difficulty.warn scales it)
  maxHideMs: 9000, // then it comes out by itself
  dazeMs: 1300, // shot at first: caught by surprise
  regrowMs: 16000,
};

/** Rocks from above: shared by the volcano, the caves and their bosses. */
export interface RockConfig {
  everyMs: [number, number];
  atOnce: [number, number];
  nearKiwiPx: number;
  warnMs: number; // Difficulty.warn scales it
  radius: number;
  damage: number;
  enemyDamage: number;
}

/** Volcano map: cracks that fill with lava in turn, and rocks from the crater. */
export const VOLCANO = {
  cracks: 9,
  crackSteps: 4,
  crackStepPx: 95,
  crackWidth: 40,
  cycleMs: 15000, // from one glow of a crack to its next
  warnMs: 1800, // it glows before it is hot (Difficulty.warn scales it)
  hotMs: 4000,
  coolMs: 1200,
  damage: 8,
  everyMs: 700,
  enemyDamage: 12,
  rocks: { everyMs: [6000, 9500], atOnce: [2, 4], nearKiwiPx: 380, warnMs: 1350, radius: 72, damage: 14, enemyDamage: 40 } satisfies RockConfig,
};

/** Fiord map: lightning strikes marked spots; a puddle carries it to everyone standing in it. */
export const FIORD = {
  puddles: 13,
  bolts: { everyMs: [5200, 8500], atOnce: [1, 3], nearKiwiPx: 360, warnMs: 1350, radius: 64, damage: 13, enemyDamage: 40 } satisfies RockConfig,
  puddleChance: 0.5, // that a bolt goes for a puddle near where it would have struck
  puddlePullPx: 260,
  puddleMul: 1.5, // both damages, in a struck puddle
  dazeMs: 1100, // predators in a struck puddle
};

/** Caves map: dark, with stone coming loose. */
export const CAVES = {
  mushrooms: 16,
  mushroomLightPx: 170,
  mushroomPoolPx: 125, // skitters stay out of this
  lightPx: 330, // how far the kiwi sees
  dimmedTo: 0.62, // of that, while the White Possum screeches
  rocks: { everyMs: [6500, 10500], atOnce: [1, 3], nearKiwiPx: 320, warnMs: 1400, radius: 62, damage: 12, enemyDamage: 40 } satisfies RockConfig,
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

const STOAT_HINT = 'Stoats weave as they run. Lead your shots, or let them come close.';
const HEDGEHOG_HINT = 'Hedgehogs curl up when hit. Keep shooting, or use the Mortar.';

/** Which predators each wave draws from. Rats arrive in packs; the others arrive alone. */
export const BUSH_MIX: EnemyMixEntry[] = [
  { kind: 'rat', fromWave: 1, weight: 10, weightPerWave: 0 },
  { kind: 'cat', fromWave: 2, weight: 3, weightPerWave: 0.6, hint: 'Cats crouch, then pounce. Sidestep!' },
  { kind: 'possum', fromWave: 3, weight: 3, weightPerWave: 0.5, hint: 'Possums throw from range. Use the trees as cover.' },
  { kind: 'dog', fromWave: 4, weight: 1.5, weightPerWave: 0.5, hint: 'Dogs charge in a line. Make them hit a tree!' },
];

/** Winter Alps (waves 6-10): whoever likes the snow. */
export const WINTER_MIX: EnemyMixEntry[] = [
  { kind: 'rat', fromWave: 6, weight: 4, weightPerWave: 0 },
  { kind: 'stoat', fromWave: 6, weight: 3.4, weightPerWave: 0.2, hint: STOAT_HINT },
  { kind: 'hare', fromWave: 6, weight: 3.4, weightPerWave: 0.2, hint: 'A hare that turns its back is about to kick snow. The Snow Blower freezes it to the spot!' },
  { kind: 'tahr', fromWave: 7, weight: 2, weightPerWave: 0.4, hint: 'The tahr sends a snowball rolling, and it flattens everyone. Step off the line, or shoot it apart!' },
  { kind: 'cat', fromWave: 8, weight: 1.2, weightPerWave: 0 },
];

/** Coast (waves 11-15): what the tide brings in, a new one each wave. */
export const COAST_MIX: EnemyMixEntry[] = [
  { kind: 'rat', fromWave: 11, weight: 3.4, weightPerWave: 0 },
  { kind: 'hedgehog', fromWave: 11, weight: 2, weightPerWave: 0, hint: HEDGEHOG_HINT },
  { kind: 'crab', fromWave: 11, weight: 3.8, weightPerWave: 0.2, hint: 'A crab has a hard shell and a soft belly. The Pincers turn it over!' },
  { kind: 'jellyfish', fromWave: 12, weight: 3, weightPerWave: 0.1, hint: 'Jellyfish drift in slowly. Keep away from the ones that glow!' },
  { kind: 'octopus', fromWave: 13, weight: 2.4, weightPerWave: 0.3, hint: 'Did that sand just move? An octopus! Step out of the circle before the ink lands.' },
];

/** Autumn Forest (waves 6-10): what buzzes, and what dances. */
export const AUTUMN_MIX: EnemyMixEntry[] = [
  { kind: 'rat', fromWave: 6, weight: 4, weightPerWave: 0 },
  { kind: 'hedgehog', fromWave: 6, weight: 2.2, weightPerWave: 0.1, hint: HEDGEHOG_HINT },
  { kind: 'wasp', fromWave: 6, weight: 3.6, weightPerWave: 0.1, hint: 'Wasps circle, and dive one by one. The Leaf Whirl sweeps up the whole swarm!' },
  { kind: 'weasel', fromWave: 7, weight: 3, weightPerWave: 0.4, hint: 'Weasels dance, and step aside when shot at. The Leaf Whirl is too wide to dodge!' },
  { kind: 'possum', fromWave: 8, weight: 1.2, weightPerWave: 0 },
];

/**
 * Glow-worm Caves (waves 11-15): things with too many legs, a new one each wave. Stoats after the kiwi's eggs came along,
 * and the possums belong to the boss.
 */
export const CAVES_MIX: EnemyMixEntry[] = [
  { kind: 'stoat', fromWave: 11, weight: 2, weightPerWave: 0, hint: STOAT_HINT },
  { kind: 'possum', fromWave: 11, weight: 1.2, weightPerWave: 0 },
  { kind: 'skitter', fromWave: 11, weight: 5, weightPerWave: 0.2, hint: 'Skitters fear the light. Stand by the glowing mushrooms!' },
  { kind: 'spider', fromWave: 12, weight: 3, weightPerWave: 0.4, hint: 'A shadow above you? Step out of the circle! The Echo shakes spiders down.' },
  { kind: 'centipede', fromWave: 13, weight: 2.2, weightPerWave: 0.4, hint: 'Shoot a centipede in the middle and you get two. Start with the tail!' },
];

/** The Volcano (waves 11-15). */
export const VOLCANO_MIX: EnemyMixEntry[] = [
  { kind: 'rat', fromWave: 11, weight: 4, weightPerWave: 0 },
  { kind: 'stoat', fromWave: 11, weight: 1.8, weightPerWave: 0, hint: STOAT_HINT },
  { kind: 'salamander', fromWave: 11, weight: 2.8, weightPerWave: 0.1, hint: 'Salamanders breathe fire, and fire does nothing to them. Run round behind it!' },
  { kind: 'beetle', fromWave: 12, weight: 2.4, weightPerWave: 0.1, hint: 'The bombardier beetle sprays backwards, and blows up when beaten. Let it do that among the others!' },
  { kind: 'dog', fromWave: 13, weight: 1.2, weightPerWave: 0.2 },
];

/** The Swamp (waves 6-10): scales and slime, a new one each wave. */
export const SWAMP_MIX: EnemyMixEntry[] = [
  { kind: 'rat', fromWave: 6, weight: 3, weightPerWave: 0 },
  { kind: 'leech', fromWave: 6, weight: 5, weightPerWave: 0.2, hint: 'Leeches crawl out of the bog and hang on. Dodge to shake them off!' },
  { kind: 'lizard', fromWave: 7, weight: 3.2, weightPerWave: 0.4, hint: 'The Monitor Lizard sweeps its tail all round. Step out of the circle!' },
  { kind: 'basilisk', fromWave: 8, weight: 3.4, weightPerWave: 0.4, hint: 'Basilisks run on water. Hit them when they stop to spit, or knock the spit away with the Whip!' },
];

/** The Desert (waves 11-15): whatever hides in the sand. */
export const DESERT_MIX: EnemyMixEntry[] = [
  { kind: 'rat', fromWave: 11, weight: 4, weightPerWave: 0 },
  { kind: 'hedgehog', fromWave: 11, weight: 1.6, weightPerWave: 0, hint: HEDGEHOG_HINT },
  { kind: 'rattler', fromWave: 11, weight: 3.4, weightPerWave: 0.2, hint: 'A rattle is a warning: step off the line, then hit the snake while it lies stretched out.' },
  { kind: 'viper', fromWave: 12, weight: 2.6, weightPerWave: 0.3, hint: 'A moving bump? A viper under the sand! The Sand Blaster digs it out.' },
  { kind: 'scorpion', fromWave: 13, weight: 2.2, weightPerWave: 0.3, hint: 'Claws stop shots from the front. Let the scorpion sting the ground, then go for it!' },
];

/** Geyser Fields (waves 6-10). */
export const GEYSER_MIX: EnemyMixEntry[] = [
  { kind: 'rat', fromWave: 6, weight: 4, weightPerWave: 0 },
  { kind: 'stoat', fromWave: 6, weight: 2.4, weightPerWave: 0, hint: STOAT_HINT },
  { kind: 'dartfrog', fromWave: 6, weight: 4.5, weightPerWave: 0.2, hint: 'Dart frogs leap right over your shots. Get them when they land!' },
  { kind: 'toad', fromWave: 7, weight: 3, weightPerWave: 0.4, hint: 'Cheeks puffed up? Here comes the tongue! A shadow above you? Here comes the rest of the toad!' },
];

/** Stormy Fiord (waves 11-15). */
export const FIORD_MIX: EnemyMixEntry[] = [
  { kind: 'rat', fromWave: 11, weight: 5, weightPerWave: 0 },
  { kind: 'stoat', fromWave: 11, weight: 1.7, weightPerWave: 0, hint: STOAT_HINT },
  { kind: 'otter', fromWave: 11, weight: 3.4, weightPerWave: 0.2, hint: 'Otters slide past on their bellies, then throw a stone. Jump aside, and watch their paws!' },
  { kind: 'eel', fromWave: 12, weight: 2.8, weightPerWave: 0.3, hint: 'Electric eels travel through the puddles. When one crackles, get out of the circle!' },
  { kind: 'possum', fromWave: 13, weight: 1.2, weightPerWave: 0 },
];

/** Enemies that arrive in packs rather than alone. */
export const PACK_KINDS: EnemyKind[] = ['rat', 'stoat', 'skitter', 'leech', 'dartfrog', 'jellyfish', 'wasp'];

/** No more than this many of these at once: each takes some watching. */
export const MOST_AT_ONCE: Partial<Record<EnemyKind, number>> = { spider: 4, centipede: 3, lizard: 5, basilisk: 5, viper: 4, scorpion: 4, salamander: 3, beetle: 4, toad: 4, eel: 3, otter: 4, hare: 6, tahr: 3, crab: 4, octopus: 3, jellyfish: 9, wasp: 9, weasel: 4 };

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
    raiders: ['rat', 'stoat', 'hedgehog', 'skitter', 'lizard', 'hare', 'crab', 'weasel'] as EnemyKind[], // the others keep the kiwi busy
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
  portalAwayPx: 250, // how far to the left and right of the kiwi they open
  travelFadeMs: 600,
};

export const FEEL = {
  hitFlashMs: 80,
  kiwiHitShakeMs: 120,
  kiwiHitShakeIntensity: 0.006,
  kiwiInvulnerableMs: 400, // short grace after a hit so swarms don't delete you instantly
};
