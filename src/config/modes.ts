import { GOALS, WAVES, type EnemyKind, type EnemyMixEntry, type GoalKind } from './balance';
import { CHAPTERS, chapterFirstWave } from './chapters';

/**
 * What a run is made of. Normal is waves and bosses, nothing else; the campaign mixes a goal into most waves; the others
 * are one kind of round, map after map. A single biome is one map of the player's choice, its waves counted from 1.
 */
export type ModeId = 'biome' | 'normal' | 'campaign' | 'forage' | 'bounty' | 'nest' | 'bossRush';

export interface ModeDef {
  id: ModeId;
  name: string;
  /** Shown on its card. */
  blurb: string;
  /** Picture on its card. */
  picture: string;
}

export const MODES: ModeDef[] = [
  { id: 'normal', name: 'Normal', blurb: 'Wave after wave of predators, and a boss at the end of each map. Nothing else to do.', picture: 'portrait-kiwi' },
  { id: 'forage', name: 'Night Foraging', blurb: 'Gather huhu grubs in the dark and carry them to your burrow before the time runs out.', picture: 'icon-grub' },
  { id: 'bounty', name: 'Most Wanted', blurb: 'One marked predator with a trick of its own. Beat it before it gets away.', picture: 'portrait-rat' },
  { id: 'nest', name: 'Nest Guard', blurb: 'They are after the eggs, not you. Chase the thieves and win the eggs back.', picture: 'icon-nest' },
  { id: 'bossRush', name: 'Boss Marathon', blurb: 'Three bosses in a row, two upgrades after each. The clock is running.', picture: 'portrait-boar' },
  { id: 'campaign', name: 'Mixed', blurb: 'A bit of everything: the task changes from wave to wave, with a boss at the end of each map.', picture: 'icon-vortex' },
];

/** What PLAY starts. */
export const DEFAULT_MODE: ModeId = 'normal';

/** Five numbered waves on a map, the boss last, with or without goals. */
export const isJourney = (mode: ModeId): boolean => mode === 'normal' || mode === 'campaign' || mode === 'biome';

export interface Round {
  wave: number;
  /** null: a plain fight, or the boss. */
  goal: GoalKind | null;
}

/** The campaign's five waves on each map. The first lets you get your bearings, the last is the boss. */
const CAMPAIGN: (GoalKind | null)[][] = [
  [null, 'forage', 'bounty', 'nest', null],
  [null, 'nest', 'bounty', 'forage', null],
  [null, 'bounty', 'forage', 'nest', null],
  [null, 'bounty', 'nest', 'forage', null],
  [null, 'nest', 'bounty', 'forage', null],
  [null, 'nest', 'forage', 'bounty', null],
  [null, 'forage', 'bounty', 'nest', null],
  [null, 'forage', 'nest', 'bounty', null],
  [null, 'nest', 'forage', 'bounty', null],
  [null, 'forage', 'bounty', 'nest', null],
];

/** The rounds of a mode on a map. Waves keep the campaign's numbers, and with them its difficulty curve. */
export function roundsOf(mode: ModeId, chapter: number): Round[] {
  const first = mode === 'biome' ? 1 : chapterFirstWave(chapter);
  if (mode === 'campaign') return CAMPAIGN[chapter % CAMPAIGN.length].map((goal, i) => ({ wave: first + i, goal }));
  if (mode === 'normal' || mode === 'biome') return Array.from({ length: WAVES.bossEvery }, (_, i) => ({ wave: first + i, goal: null }));
  if (mode === 'bossRush') return [{ wave: first + WAVES.bossEvery - 1, goal: null }];
  return Array.from({ length: GOALS.roundsPerMap }, (_, i) => ({ wave: first + i, goal: mode }));
}

export const firstWaveOf = (mode: ModeId, chapter: number): number => roundsOf(mode, chapter)[0].wave;
export const isLastRound = (mode: ModeId, chapter: number, wave: number): boolean => wave >= roundsOf(mode, chapter).at(-1)!.wave;
export const goalOf = (mode: ModeId, chapter: number, wave: number): GoalKind | null => roundsOf(mode, chapter).find((r) => r.wave === wave)?.goal ?? null;

/** What the player calls this wave: its number on the journey, or its place in the mode's own count. */
export function roundNumber(mode: ModeId, chapter: number, wave: number): number {
  if (isJourney(mode)) return wave;
  const before = CHAPTERS[chapter].stage * roundsOf(mode, chapter).length;
  return before + wave - firstWaveOf(mode, chapter) + 1;
}

/** Upgrade cards for a wave just survived. Without goals to win them, the plain waves after a map's first bring one each. */
export function cardsFor(mode: ModeId, chapter: number, wave: number, goalWon: boolean): number {
  if (wave % WAVES.bossEvery === 0) return mode === 'bossRush' ? 2 : 1;
  if (goalOf(mode, chapter, wave)) return goalWon ? 1 : 0;
  return (mode === 'normal' || mode === 'biome') && wave > firstWaveOf(mode, chapter) ? 1 : 0;
}

/** Who comes on a map in this mode. Where its waves count from 1, so do the waves its predators first turn up on. */
export function mixFor(mode: ModeId, chapter: number): EnemyMixEntry[] {
  const early = chapterFirstWave(chapter) - firstWaveOf(mode, chapter);
  return mode === 'biome' && early ? CHAPTERS[chapter].mix.map((m) => ({ ...m, fromWave: m.fromWave - early })) : CHAPTERS[chapter].mix;
}

/** How a wanted predator makes life difficult. */
export type Trick = 'thief' | 'ghost' | 'pack';

export interface Bounty {
  name: string;
  kind: EnemyKind;
  trick: Trick;
  /** Who guards a pack leader. */
  guard?: EnemyKind;
}

export const TRICK_HINT: Record<Trick, string> = {
  thief: 'Eats your honey to heal. Cut it off!',
  ghost: 'Vanishes when hurt. Follow the puffs!',
  pack: 'Its guards shield it. Take them out first!',
};

/** Wanted on each map. The campaign uses the first one; the bounty mode goes through all three. */
export const BOUNTIES: Bounty[][] = [
  [
    { name: 'Nibbles', kind: 'rat', trick: 'thief' },
    { name: 'Scarface', kind: 'cat', trick: 'ghost' },
    { name: 'The Corporal', kind: 'dog', trick: 'pack', guard: 'rat' },
  ],
  [
    { name: 'The Phantom', kind: 'hare', trick: 'ghost' },
    { name: 'Sweet Tooth', kind: 'rat', trick: 'thief' },
    { name: 'Old Icehorn', kind: 'tahr', trick: 'pack', guard: 'stoat' },
  ],
  [
    { name: 'The Admiral', kind: 'crab', trick: 'pack', guard: 'rat' },
    { name: 'Pincushion', kind: 'hedgehog', trick: 'thief' },
    { name: 'The Shadow', kind: 'octopus', trick: 'ghost' },
  ],
  [
    { name: 'Rusty', kind: 'weasel', trick: 'ghost' },
    { name: 'The Collector', kind: 'hedgehog', trick: 'thief' },
    { name: 'The Sergeant', kind: 'wasp', trick: 'pack', guard: 'wasp' },
  ],
  [
    { name: 'The Night Watchman', kind: 'spider', trick: 'pack', guard: 'skitter' },
    { name: 'Whisper', kind: 'stoat', trick: 'ghost' },
    { name: 'Crumbs', kind: 'skitter', trick: 'thief' },
  ],
  [
    { name: 'Captain Ash', kind: 'salamander', trick: 'pack', guard: 'stoat' },
    { name: 'Hot Paws', kind: 'stoat', trick: 'thief' },
    { name: 'Cinder', kind: 'beetle', trick: 'ghost' },
  ],
  [
    { name: 'Mudface', kind: 'toad', trick: 'pack', guard: 'dartfrog' },
    { name: 'Puff of Steam', kind: 'stoat', trick: 'ghost' },
    { name: 'The Cook', kind: 'toad', trick: 'thief' },
  ],
  [
    { name: 'Thunderpaw', kind: 'otter', trick: 'ghost' },
    { name: 'The Boatswain', kind: 'eel', trick: 'pack', guard: 'rat' },
    { name: 'Soggy Sock', kind: 'otter', trick: 'thief' },
  ],
  [
    { name: 'Bogdweller', kind: 'lizard', trick: 'pack', guard: 'leech' },
    { name: 'Wet Feet', kind: 'basilisk', trick: 'ghost' },
    { name: 'The Glutton', kind: 'lizard', trick: 'thief' },
  ],
  [
    { name: 'The Bone Rattle', kind: 'rattler', trick: 'pack', guard: 'rat' },
    { name: 'Mirage', kind: 'rattler', trick: 'ghost' },
    { name: 'Dune Raider', kind: 'hedgehog', trick: 'thief' },
  ],
];

/** Who is wanted in this round. */
export function bountyOf(mode: ModeId, chapter: number, wave: number): Bounty {
  const list = BOUNTIES[chapter % BOUNTIES.length];
  return list[mode === 'bounty' ? (wave - firstWaveOf(mode, chapter)) % list.length : 0];
}

export const GOAL_WON: Record<GoalKind, string> = { forage: 'Dinner is served!', bounty: 'Bounty collected!', nest: 'The eggs are safe!' };
export const GOAL_LOST: Record<GoalKind, string> = { forage: 'The night is over', bounty: 'It got away!', nest: 'The nest is empty' };
