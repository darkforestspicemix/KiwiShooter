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
