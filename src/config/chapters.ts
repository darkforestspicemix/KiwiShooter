import { WAVES, WEAPONS, type BulletWeaponStats, type EnemyKind } from './balance';

/** One map: five waves ending in a boss. Data only; the game scene reads it. */
export interface ChapterDef {
  id: string;
  name: string;
  subtitle: string;
  mapSeed: number;
  /** Slot-1 weapon on this map. Main-weapon upgrades carry over to it. */
  mainWeapon: BulletWeaponStats;
  boss: EnemyKind;
}

export const CHAPTERS: ChapterDef[] = [
  {
    id: 'bush',
    name: 'Native Bush',
    subtitle: 'Waves 1–5',
    mapSeed: 2026,
    mainWeapon: WEAPONS.fernFlinger,
    boss: 'boar',
  },
  {
    // Placeholder so the whole flow (portal, carried state, prize screen) can be played now.
    // M11 replaces it with the Winter Alps: snow map, stoats, Stoat Matriarch, Frost Flinger.
    id: 'bush-deep',
    name: 'Deeper Bush',
    subtitle: 'Waves 6–10 · the Winter Alps are coming soon',
    mapSeed: 7331,
    mainWeapon: WEAPONS.fernFlinger,
    boss: 'boar',
  },
];

/** First wave number of a chapter (1-based waves, 0-based chapters). */
export function chapterFirstWave(chapter: number, bossEvery = WAVES.bossEvery): number {
  return chapter * bossEvery + 1;
}

export function isLastChapter(chapter: number, total = CHAPTERS.length): boolean {
  return chapter >= total - 1;
}
