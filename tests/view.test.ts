import { describe, expect, it } from 'vitest';
import { idOf } from '../src/view/ids';
import { ViewBus } from '../src/view/ViewBus';
import { actorView, enemyView, obstacleType, pickupViews, projectileViews, type SpriteLike } from '../src/view/snapshot';
import type { ViewEvent } from '../src/view/types';

const sprite = (over: Partial<SpriteLike> = {}): SpriteLike => ({
  x: 10, y: 20, rotation: 1, scaleX: 1, scaleY: 1, visible: true, alpha: 1, active: true, texture: { key: 'rat' }, ...over,
});

describe('ids', () => {
  it('are stable per object and unique across objects', () => {
    const a = {};
    const b = {};
    expect(idOf(a)).toBe(idOf(a));
    expect(idOf(a)).not.toBe(idOf(b));
  });
});

describe('ViewBus', () => {
  it('delivers events to every listener until it unsubscribes', () => {
    const bus = new ViewBus();
    const got: ViewEvent[] = [];
    const off = bus.on((e) => got.push(e));
    bus.on(() => {});
    bus.emit({ type: 'kiwiHurt' });
    off();
    bus.emit({ type: 'kiwiHurt' });
    expect(got).toHaveLength(1);
    expect(bus.size).toBe(1);
  });
});

describe('snapshot pieces', () => {
  it('actorView copies what a view needs, including pose and tint', () => {
    const s = sprite({ isTinted: true, tintTopLeft: 0xa8dcff, texture: { key: 'hedgehog-curled' } });
    const v = actorView(s, 'dizzy');
    expect(v).toMatchObject({ x: 10, y: 20, rotation: 1, pose: 'hedgehog-curled', status: 'dizzy', tint: 0xa8dcff });
    expect(v.id).toBe(idOf(s));
    expect(actorView(sprite()).tint).toBeNull();
  });
  it('enemyView adds kind, boss and untargetable', () => {
    const v = enemyView({ ...sprite(), kind: 'matriarch', untargetable: true }, null, true);
    expect(v).toMatchObject({ kind: 'matriarch', boss: true, untargetable: true });
  });
  it('skips inactive projectiles and pickups', () => {
    expect(projectileViews([sprite(), sprite({ active: false })], false)).toHaveLength(1);
    expect(pickupViews([{ ...sprite(), kind: 'honey' }, { ...sprite({ active: false }), kind: 'crate' }])).toHaveLength(1);
  });
  it('maps every theme texture to an obstacle type', () => {
    expect(['tree', 'tree-snow'].map(obstacleType)).toEqual(['tree', 'tree']);
    expect(obstacleType('rock')).toBe('rock');
    expect(['log', 'log-snow', 'drift-log'].map(obstacleType)).toEqual(['log', 'log', 'log']);
    expect(['logV', 'logV-snow', 'drift-logV'].map(obstacleType)).toEqual(['logV', 'logV', 'logV']);
    expect(['drift', 'drift-cracked'].map(obstacleType)).toEqual(['drift', 'drift']);
  });
});
