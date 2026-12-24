import { gentleMix } from '../systems/crawlers';
import { AUTUMN_MIX, BUSH_MIX, CAVES_MIX, COAST_MIX, DESERT_MIX, FIORD_MIX, GEYSER_MIX, SWAMP_MIX, VOLCANO_MIX, WAVES, WEAPONS, WINTER_MIX, type BulletWeaponStats, type EnemyKind, type EnemyMixEntry, type MortarWeaponStats } from './balance';

export type Biome = 'bush' | 'winter' | 'coast' | 'autumn' | 'caves' | 'volcano' | 'geysers' | 'fiord' | 'swamp' | 'desert';

/** One map: five waves ending in a boss. Data only; the game scene reads it. */
export interface ChapterDef {
  id: string;
  name: string;
  /** How far into a run it comes, from 0: sets its waves, and with them how hard it is. */
  stage: number;
  /** Where its portals can lead (indices in CHAPTERS); two of them open, see systems/worlds. None: the run ends here. */
  next: number[];
  subtitle: string;
  mapSeed: number;
  /** Slot-1 weapon on this map. Main-weapon upgrades carry over to it. */
  mainWeapon: BulletWeaponStats;
  /** Slots 2 and 3, where the map brings its own; upgrades carry over to them, too. Otherwise the Scatter and the Mortar. */
  kit?: { second: BulletWeaponStats; heavy: MortarWeaponStats; hint: string };
  boss: EnemyKind;
  biome: Biome;
  /** Of the portal that leads here. */
  portalColor: number;
  mix: EnemyMixEntry[];
  /** Shown under "BOSS" when the boss wave starts. */
  bossHint: string;
  /** Shown when this chapter brings a new slot-1 weapon. */
  mainWeaponHint: string;
}

/**
 * The worlds. A run goes through one of each stage, and the player picks the way at the portals:
 *   Native Bush → Winter Alps   → The Coast, the Volcano, the Stormy Fiord or the Desert
 *               → Autumn Forest → Glow-worm Caves, the Volcano or the Stormy Fiord
 *               → Geyser Fields → The Coast, Glow-worm Caves, the Volcano or the Desert
 *               → The Swamp     → The Coast, Glow-worm Caves, the Stormy Fiord or the Desert
 */
export const CHAPTERS: ChapterDef[] = [
  {
    id: 'bush',
    name: 'Native Bush',
    stage: 0,
    next: [1, 3, 6, 8],
    subtitle: 'Waves 1–5',
    mapSeed: 2026,
    mainWeapon: WEAPONS.fernFlinger,
    boss: 'boar',
    biome: 'bush',
    portalColor: 0x7ac943,
    mix: BUSH_MIX,
    bossHint: 'Wild Boar! Step out of the red circle. Make it charge into a tree!',
    mainWeaponHint: 'Fast single shots',
  },
  {
    id: 'winter',
    name: 'Winter Alps',
    stage: 1,
    next: [2, 5, 7, 9],
    subtitle: 'Waves 6–10 · ice, snowdrifts, and snowballs as big as you',
    mapSeed: 7331,
    mainWeapon: WEAPONS.frostFlinger,
    kit: { second: WEAPONS.snowBlower, heavy: WEAPONS.rollingSnowball, hint: 'Keep the Snow Blower on them and they freeze solid. The Snowball grows as it rolls' },
    boss: 'matriarch',
    biome: 'winter',
    portalColor: 0x8fd4ff,
    mix: WINTER_MIX,
    bossHint: 'Stoat Warlord! Watch the snow bump, step out of the red ring, then hit it while it is dazed.',
    mainWeaponHint: 'Shots slow enemies down',
  },
  {
    id: 'coast',
    name: 'The Coast',
    stage: 2,
    next: [],
    subtitle: 'Waves 11–15 · the tide, and all it brings in',
    mapSeed: 9001,
    mainWeapon: WEAPONS.pauaDisc,
    kit: { second: WEAPONS.pincers, heavy: WEAPONS.pufferMine, hint: 'The Pincers crack shells from close by. The Pufferfish lies in wait, then sends spines everywhere' },
    boss: 'bighog',
    biome: 'coast',
    portalColor: 0x2fd8c0,
    mix: COAST_MIX,
    bossHint: 'Giant Hedgehog! Its spines block shots from the front: hit it from the side, or while it is dizzy after a roll.',
    mainWeaponHint: 'Discs bounce off rocks and logs twice',
  },
  {
    id: 'autumn',
    name: 'Autumn Forest',
    stage: 1,
    next: [4, 5, 7],
    subtitle: 'Waves 6–10 · golden leaves, and who hides in them',
    mapSeed: 4242,
    mainWeapon: WEAPONS.leafBlades,
    kit: { second: WEAPONS.leafWhirl, heavy: WEAPONS.beehive, hint: 'The Whirl takes everyone along and sweeps shots away. The Hive sends out its bees' },
    boss: 'stag',
    biome: 'autumn',
    portalColor: 0xffa52e,
    mix: AUTUMN_MIX,
    bossHint: 'The Stag! Make it run its antlers into a tree, then hit it while it is stuck.',
    mainWeaponHint: 'Two blades at once, each cutting through an enemy',
  },
  {
    id: 'caves',
    name: 'Glow-worm Caves',
    stage: 2,
    next: [],
    subtitle: 'Waves 11–15 · darkness, and too many legs',
    mapSeed: 6118,
    mainWeapon: WEAPONS.glowBeam,
    kit: { second: WEAPONS.echo, heavy: WEAPONS.lantern, hint: 'The Echo bounces off stone and shakes spiders down. The Lantern lures everyone, then bursts' },
    boss: 'whitepossum',
    biome: 'caves',
    portalColor: 0x4f7dff,
    mix: CAVES_MIX,
    bossHint: 'White Possum! When it climbs to the ceiling, keep moving. Hit it when it drops down dizzy.',
    mainWeaponHint: 'Sparks jump on to enemies nearby',
  },
  {
    id: 'volcano',
    name: 'The Volcano',
    stage: 2,
    next: [],
    subtitle: 'Waves 11–15 · lava cracks, falling rock, and breath of fire',
    mapSeed: 8053,
    mainWeapon: WEAPONS.emberBlaster,
    kit: { second: WEAPONS.flamethrower, heavy: WEAPONS.lavaBall, hint: 'The Flamethrower burns everyone in front of you. The Lava Ball leaves a burning pool behind' },
    boss: 'goat',
    biome: 'volcano',
    portalColor: 0xff4a1c,
    mix: VOLCANO_MIX,
    bossHint: 'The Goat! Stay out of the red circles, and make it ram a rock.',
    mainWeaponHint: 'Sets enemies on fire',
  },
  {
    id: 'geysers',
    name: 'Geyser Fields',
    stage: 1,
    next: [2, 4, 5, 9],
    subtitle: 'Waves 6–10 · geysers like clockwork, and frogs that ride them',
    mapSeed: 5177,
    mainWeapon: WEAPONS.mudPopper,
    kit: { second: WEAPONS.steamJet, heavy: WEAPONS.pocketGeyser, hint: 'The Steam Jet blows them away, and you back a step. The Pocket Geyser throws everyone into the air' },
    boss: 'ferret',
    biome: 'geysers',
    portalColor: 0xf6ee4e,
    mix: GEYSER_MIX,
    bossHint: 'The Ferret! It dives into the geysers. Keep off the bubbling ones, and hit it when it lands on its nose.',
    mainWeaponHint: 'Mud balls burst and splash everyone nearby',
  },
  {
    id: 'fiord',
    name: 'Stormy Fiord',
    stage: 2,
    next: [],
    subtitle: 'Waves 11–15 · lightning, and what swims in the puddles',
    mapSeed: 3364,
    mainWeapon: WEAPONS.surgeCannon,
    kit: { second: WEAPONS.sparker, heavy: WEAPONS.stormBuoy, hint: 'The Sparker jumps from one to the next and stops them. The Buoy calls lightning down on whoever comes near' },
    boss: 'wallaby',
    biome: 'fiord',
    portalColor: 0xa06bff,
    mix: FIORD_MIX,
    bossHint: 'Furious Wallaby! Slip through the gaps in its waves, then hit it while it is out of breath.',
    mainWeaponHint: 'A wave that rolls over several at once and pushes them back',
  },
  {
    id: 'swamp',
    name: 'The Swamp',
    stage: 1,
    next: [2, 4, 7, 9],
    subtitle: 'Waves 6–10 · deep bog, and everything that lives in it',
    mapSeed: 1913,
    mainWeapon: WEAPONS.blowgun,
    kit: { second: WEAPONS.flaxWhip, heavy: WEAPONS.mushroomPot, hint: 'The Whip clears the space around you and swats shots away. The Pot leaves a cloud of spores behind' },
    boss: 'croc',
    biome: 'swamp',
    portalColor: 0x3f9a4a,
    mix: SWAMP_MIX,
    bossHint: 'Old Crocodile! Get out of the red circles. Let it bite into a tree, then hit it while it is stuck.',
    mainWeaponHint: 'Poison darts: three in the same predator hurt the most',
  },
  {
    id: 'desert',
    name: 'The Desert',
    stage: 2,
    next: [],
    subtitle: 'Waves 11–15 · quicksand, storms, and things that rattle',
    mapSeed: 2718,
    mainWeapon: WEAPONS.cactusGun,
    kit: { second: WEAPONS.sandBlast, heavy: WEAPONS.sandVortex, hint: 'The Sand Blaster slows everyone and digs up vipers. The Vortex drags them all together, then bursts' },
    boss: 'cobra',
    biome: 'desert',
    portalColor: 0xe8b45a,
    mix: DESERT_MIX,
    bossHint: 'King Cobra! Keep off the red circles. After its last strike its nose is in the sand: now!',
    mainWeaponHint: 'Cactus balls burst into needles',
  },
];

/** Worlds in one run, whichever way it goes. */
export const STAGES = 1 + Math.max(...CHAPTERS.map((c) => c.stage));

/** First wave number of a chapter (1-based waves, 0-based chapters). */
export function chapterFirstWave(chapter: number, bossEvery = WAVES.bossEvery): number {
  return CHAPTERS[chapter].stage * bossEvery + 1;
}

export function isLastChapter(chapter: number): boolean {
  return CHAPTERS[chapter].next.length === 0;
}

/** A way there from the first map, that map not included. Where there are several, the first. */
export function pathTo(chapter: number): number[] {
  const from = CHAPTERS.findIndex((c) => c.next.includes(chapter));
  return from < 0 ? [] : [...pathTo(from), from];
}

/** What the kiwi carries in slots 2 and 3 on a map. */
export function kitOf(c: ChapterDef): { second: BulletWeaponStats; heavy: MortarWeaponStats } {
  return c.kit ?? { second: WEAPONS.kauriScatter, heavy: WEAPONS.moaMortar };
}

/** Everyone who can turn up on a map, the kiwi included. */
export function castOf(chapter: ChapterDef): ('kiwi' | EnemyKind)[] {
  return ['kiwi', ...new Set([...gentleMix(chapter.mix).map((m) => m.kind), chapter.boss])];
}
