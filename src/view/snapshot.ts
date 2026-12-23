import type { EnemyKind, PickupKind } from '../config/balance';
import { idOf } from './ids';
import type { ActorView, EnemyView, ObstacleType, PickupView, ProjectileView, StatusIcon } from './types';

/** What the snapshot needs from a sprite. Phaser objects fit this shape; tests use plain objects. */
export interface SpriteLike {
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  visible: boolean;
  alpha: number;
  active: boolean;
  lift?: number;
  isTinted?: boolean;
  tintTopLeft?: number;
  texture: { key: string };
}

export function actorView(s: SpriteLike, status: StatusIcon = null): ActorView {
  return {
    id: idOf(s),
    x: s.x,
    y: s.y,
    rotation: s.rotation,
    scaleX: s.scaleX,
    scaleY: s.scaleY,
    visible: s.visible,
    alpha: s.alpha,
    pose: s.texture.key,
    status,
    tint: s.isTinted ? (s.tintTopLeft ?? null) : null,
    lift: s.lift ?? 0,
  };
}

export function enemyView(
  s: SpriteLike & { kind: EnemyKind; untargetable: boolean; size?: number; burning?: boolean; poisoned?: boolean; link?: number },
  status: StatusIcon,
  boss: boolean,
): EnemyView {
  const size = s.size ?? 1;
  return { ...actorView(s, status), scaleX: s.scaleX / size, scaleY: s.scaleY / size, size, kind: s.kind, boss, untargetable: s.untargetable, burning: s.burning ?? false, poisoned: s.poisoned ?? false, link: s.link ?? 0 };
}

/** Active projectiles only. */
export function projectileViews(list: readonly SpriteLike[], hostile: boolean): ProjectileView[] {
  return list
    .filter((p) => p.active)
    .map((p) => ({ id: idOf(p), texture: p.texture.key, x: p.x, y: p.y, rotation: p.rotation, hostile }));
}

export function pickupViews(list: readonly (SpriteLike & { kind: PickupKind })[]): PickupView[] {
  return list.filter((p) => p.active).map((p) => ({ id: idOf(p), kind: p.kind, x: p.x, y: p.y, visible: p.visible }));
}

/** Maps a texture key from any map theme to its obstacle type. */
export function obstacleType(textureKey: string): ObstacleType {
  if (textureKey.startsWith('tree')) return 'tree';
  if (textureKey.startsWith('rock')) return 'rock';
  if (textureKey.startsWith('drift-log')) return textureKey.endsWith('V') ? 'logV' : 'log';
  if (textureKey.startsWith('drift')) return 'drift';
  return textureKey.includes('logV') ? 'logV' : 'log';
}
