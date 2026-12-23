import { BUSH_MIX, COAST_MIX, WAVES, WEAPONS, WINTER_MIX, type BulletWeaponStats, type EnemyKind, type EnemyMixEntry } from './balance';

export type Biome = 'bush' | 'winter' | 'coast';

/** One map: five waves ending in a boss. Data only; the game scene reads it. */
export interface ChapterDef {
  id: string;
  name: string;
  subtitle: string;
  mapSeed: number;
  /** Slot-1 weapon on this map. Main-weapon upgrades carry over to it. */
  mainWeapon: BulletWeaponStats;
  boss: EnemyKind;
  biome: Biome;
  mix: EnemyMixEntry[];
  /** Shown under "BOSS" when the boss wave starts. */
  bossHint: string;
  /** Shown when this chapter brings a new slot-1 weapon. */
  mainWeaponHint: string;
}

export const CHAPTERS: ChapterDef[] = [
  {
    id: 'bush',
    name: 'Native Bush',
    subtitle: 'Waves 1–5',
    mapSeed: 2026,
    mainWeapon: WEAPONS.fernFlinger,
    boss: 'boar',
    biome: 'bush',
    mix: BUSH_MIX,
    bossHint: 'Wild Boar! Step out of the red circle. Make it charge into a tree!',
    mainWeaponHint: 'Fast single shots',
  },
  {
    id: 'winter',
    name: 'Winter Alps',
    subtitle: 'Waves 6–10 · ice, snowdrifts and stoats',
    mapSeed: 7331,
    mainWeapon: WEAPONS.frostFlinger,
    boss: 'matriarch',
    biome: 'winter',
    mix: WINTER_MIX,
    bossHint: 'Stoat Matriarch! Watch the snow bump, step out of the red ring, then hit her while she is dazed.',
    mainWeaponHint: 'Shots slow enemies down',
  },
  {
    id: 'coast',
    name: 'The Coast',
    subtitle: 'Waves 11–15 · dunes, driftwood and the tide',
    mapSeed: 9001,
    mainWeapon: WEAPONS.pauaDisc,
    boss: 'bighog',
    biome: 'coast',
    mix: COAST_MIX,
    bossHint: 'Giant Hedgehog! Its spines block shots from the front: hit it from the side, or while it is dizzy after a roll.',
    mainWeaponHint: 'Discs bounce off rocks and logs twice',
  },
];

/** First wave number of a chapter (1-based waves, 0-based chapters). */
export function chapterFirstWave(chapter: number, bossEvery = WAVES.bossEvery): number {
  return chapter * bossEvery + 1;
}

export function isLastChapter(chapter: number, total = CHAPTERS.length): boolean {
  return chapter >= total - 1;
}

/** Everyone who can turn up on a map, the kiwi included. */
export function castOf(chapter: ChapterDef): ('kiwi' | EnemyKind)[] {
  return ['kiwi', ...new Set([...chapter.mix.map((m) => m.kind), chapter.boss])];
}
