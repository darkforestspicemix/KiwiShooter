import { UPGRADE_TUNING as T, type BulletWeaponStats, type MortarWeaponStats } from '../config/balance';

export type UpgradeId =
  | 'mainDamage'
  | 'mainRate'
  | 'mainPierce'
  | 'scatterPellets'
  | 'scatterPush'
  | 'mortarCluster'
  | 'mortarQuick'
  | 'maxHealth'
  | 'doubleDash'
  | 'loudCall';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  text: string;
  maxStacks: number;
  group: 'Main weapon' | 'Second weapon' | 'Heavy weapon' | 'Kiwi';
}

/** The card pool. Upgrades belong to a slot, and apply to whatever weapon the map puts in it. */
export const UPGRADES: UpgradeDef[] = [
  { id: 'mainDamage', group: 'Main weapon', name: 'Sharper Seeds', text: `+${T.mainDamagePerStack * 100}% damage`, maxStacks: 3 },
  { id: 'mainRate', group: 'Main weapon', name: 'Quick Draw', text: `+${T.mainRatePerStack * 100}% fire rate`, maxStacks: 3 },
  { id: 'mainPierce', group: 'Main weapon', name: 'Piercing Shot', text: 'Shots pass through 1 more enemy', maxStacks: 2 },
  { id: 'scatterPellets', group: 'Second weapon', name: 'Fuller Fan', text: `+${T.scatterPelletsPerStack} shots at once`, maxStacks: 2 },
  { id: 'scatterPush', group: 'Second weapon', name: 'Big Push', text: `+${T.scatterPushPerStack * 100}% knockback`, maxStacks: 2 },
  { id: 'mortarCluster', group: 'Heavy weapon', name: 'Cluster Burst', text: `${T.mortarClusterCount} small extra blasts around each impact`, maxStacks: 1 },
  { id: 'mortarQuick', group: 'Heavy weapon', name: 'Quick Lob', text: `−${T.mortarQuickPerStack * 100}% cooldown`, maxStacks: 2 },
  { id: 'maxHealth', group: 'Kiwi', name: 'Tough Kiwi', text: `+${T.maxHealthPerStack} max health`, maxStacks: 3 },
  { id: 'doubleDash', group: 'Kiwi', name: 'Double Dash', text: 'Dodge has 2 charges', maxStacks: 1 },
  { id: 'loudCall', group: 'Kiwi', name: 'Loud Call', text: `Kiwi Call charges ${T.callChargePerStack * 100}% faster`, maxStacks: 2 },
];

export function countOf(owned: readonly UpgradeId[], id: UpgradeId): number {
  return owned.filter((o) => o === id).length;
}

/** Up to `n` different cards, never one already at its max. */
export function drawCards(owned: readonly UpgradeId[], rng: () => number, n = 3, pool = UPGRADES): UpgradeDef[] {
  const open = pool.filter((u) => countOf(owned, u.id) < u.maxStacks);
  for (let i = open.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [open[i], open[j]] = [open[j], open[i]];
  }
  return open.slice(0, n);
}

/** Slot-1 weapon with main-weapon upgrades applied (they carry over whichever weapon it is). */
export function upgradeMainWeapon(stats: BulletWeaponStats, owned: readonly UpgradeId[]): BulletWeaponStats {
  return {
    ...stats,
    damage: stats.damage * (1 + T.mainDamagePerStack * countOf(owned, 'mainDamage')),
    fireIntervalMs: stats.fireIntervalMs / (1 + T.mainRatePerStack * countOf(owned, 'mainRate')),
    ...(stats.burnDamage && { burnDamage: stats.burnDamage * (1 + T.mainDamagePerStack * countOf(owned, 'mainDamage')) }),
    pierce: (stats.pierce ?? 0) + T.mainPiercePerStack * countOf(owned, 'mainPierce'),
  };
}

export function upgradeSecondWeapon(stats: BulletWeaponStats, owned: readonly UpgradeId[]): BulletWeaponStats {
  const fan = countOf(owned, 'scatterPellets');
  return {
    ...stats,
    pellets: stats.pellets + T.scatterPelletsPerStack * fan,
    spreadDeg: stats.spreadDeg + T.scatterSpreadPerStack * fan,
    knockback: stats.knockback * (1 + T.scatterPushPerStack * countOf(owned, 'scatterPush')),
  };
}

export function upgradeHeavyWeapon(stats: MortarWeaponStats, owned: readonly UpgradeId[]): MortarWeaponStats {
  return {
    ...stats,
    fireIntervalMs: stats.fireIntervalMs * Math.pow(1 - T.mortarQuickPerStack, countOf(owned, 'mortarQuick')),
    cluster: countOf(owned, 'mortarCluster') > 0 ? T.mortarClusterCount : 0,
  };
}

export interface KiwiMods {
  maxHealth: number;
  dashCharges: number;
  callChargeMul: number;
}

export function kiwiMods(baseHealth: number, owned: readonly UpgradeId[]): KiwiMods {
  return {
    maxHealth: baseHealth + T.maxHealthPerStack * countOf(owned, 'maxHealth'),
    dashCharges: 1 + T.dashChargesPerStack * countOf(owned, 'doubleDash'),
    callChargeMul: 1 + T.callChargePerStack * countOf(owned, 'loudCall'),
  };
}
