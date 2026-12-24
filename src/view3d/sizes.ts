import type { CharacterId } from './characters';

/** Model units to scene units, so each animal matches its size in the game. */
export const SIZE: Record<CharacterId, number> = {
  kiwi: 1.25, rat: 1.14, cat: 1.35, possum: 1.23, dog: 1.48, stoat: 1.07, matriarch: 2.07, hedgehog: 1.10, bighog: 2.37, boar: 2.28,
  stag: 1.62, whitepossum: 2.1, goat: 1.8, ferret: 2.0, wallaby: 1.75, skitter: 0.62, spider: 0.98, centipede: 0.95,
  leech: 1.15, lizard: 1.25, basilisk: 1.15, croc: 1.9, rattler: 1.3, viper: 1.38, scorpion: 1.2, cobra: 1.6,
  salamander: 1.3, beetle: 1.2, toad: 1.38, dartfrog: 0.88, eel: 1.3, otter: 1.12,
  hare: 1.05, tahr: 1.3, crab: 1.12, octopus: 1.15, jellyfish: 0.88, wasp: 0.86, weasel: 1.0,
};
