import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CAVES_MIX, CENTIPEDE, MOST_AT_ONCE, PACK_KINDS, WEAPONS } from '../src/config/balance';
import { CHAPTERS, castOf, kitOf } from '../src/config/chapters';
import { edgeOfLight, ropeStep } from '../src/systems/behaviours';
import { crawlersOn, gentleMix, saveCrawlers, standIn } from '../src/systems/crawlers';
import { Limb } from '../src/view3d/motion';

const store = (v: Record<string, string> = {}) => ({ getItem: (k: string) => v[k] ?? null, setItem: (k: string, x: string) => void (v[k] = x) });
const caves = CHAPTERS.find((c) => c.id === 'caves')!;

describe('the edge of the light', () => {
  const lights = [{ x: 0, y: 0, r: 100 }];

  it('is no matter while the kiwi stands in the dark', () => {
    expect(edgeOfLight({ x: 300, y: 0 }, { x: 200, y: 0 }, lights, 20, 1)).toBeNull();
  });

  it('stops whoever comes for a kiwi in the light', () => {
    const far = edgeOfLight({ x: 400, y: 0 }, { x: 10, y: 0 }, lights, 20, 1)!;
    expect(far.at).toBe(false);
    const near = edgeOfLight({ x: 121, y: 0 }, { x: 10, y: 0 }, lights, 20, 1)!;
    expect(near.at).toBe(true);
    expect(Math.hypot(near.to.x, near.to.y)).toBeGreaterThan(100); // sidles round, outside
  });
});

describe('a chain', () => {
  it('follows at its own length, facing the one ahead', () => {
    let me = { x: 0, y: 0 };
    const ahead = { x: 0, y: 0 };
    for (let i = 0; i < 200; i++) {
      ahead.x += 3;
      ahead.y = Math.sin(i / 15) * 40;
      me = ropeStep(me, ahead, 23);
      expect(Math.hypot(ahead.x - me.x, ahead.y - me.y)).toBeLessThanOrEqual(23.01);
    }
    expect(Math.hypot(ahead.x - me.x, ahead.y - me.y)).toBeCloseTo(23, 1);
  });
});

describe('the caves', () => {
  it('bring their own second and heavy weapon, and the other maps the old ones', () => {
    expect(kitOf(caves)).toMatchObject({ second: WEAPONS.echo, heavy: WEAPONS.lantern });
    expect(kitOf(CHAPTERS[0])).toMatchObject({ second: WEAPONS.kauriScatter, heavy: WEAPONS.moaMortar });
  });

  it('have one new animal in each of the first waves, and never too many of the demanding ones', () => {
    const from = (k: string) => CAVES_MIX.find((m) => m.kind === k)!.fromWave;
    expect([from('skitter'), from('spider'), from('centipede')]).toEqual([11, 12, 13]);
    expect(PACK_KINDS).toContain('skitter');
    expect(MOST_AT_ONCE.spider! + MOST_AT_ONCE.centipede!).toBeLessThan(10);
    expect(CENTIPEDE.pieces).toBeGreaterThan(3);
  });
});

describe('spiders off', () => {
  it('is remembered', () => {
    const st = store();
    expect(crawlersOn(st)).toBe(true);
    saveCrawlers(false, st);
    expect(crawlersOn(st)).toBe(false);
  });

  it('sends others in their place, each with its own weight and wave', () => {
    const mix = gentleMix(CAVES_MIX, false);
    expect(mix.some((m) => ['skitter', 'spider', 'centipede'].includes(m.kind))).toBe(false);
    const sum = (m: typeof mix) => m.reduce((a, e) => a + e.weight, 0);
    expect(sum(mix)).toBeCloseTo(sum(CAVES_MIX));
    expect(new Set(mix.map((m) => m.kind)).size).toBe(mix.length);
    expect(standIn('spider', false)).toBe('possum');
    expect(standIn('dog', false)).toBe('dog');
    expect(gentleMix(CAVES_MIX, true)).toBe(CAVES_MIX);
    expect(castOf(caves)).toContain('spider');
  });
});

describe('an insect leg', () => {
  const build = () => {
    const root = new THREE.Group();
    const body = new THREE.Object3D();
    const thigh = new THREE.Object3D();
    const shin = new THREE.Object3D();
    const foot = new THREE.Object3D();
    root.add(body.add(thigh.add(shin.add(foot))));
    body.position.set(0.3, 0.6, 0);
    thigh.position.set(0, 0, 0.3);
    shin.position.set(0.1, 0.7, 0.6);
    const limb = new Limb(thigh, shin, body.position.clone(), 0.02);
    foot.position.copy(limb.rest).sub(body.position).sub(thigh.position).sub(shin.position);
    return { root, body, limb, foot, shin };
  };

  it('puts its foot where it is told, with the knee up', () => {
    const { root, body, limb, foot, shin } = build();
    for (const [dx, dy, dz] of [[0, 0, 0], [0.4, 0, 0.1], [-0.4, 0.3, -0.2]]) {
      const to = limb.rest.clone().add(new THREE.Vector3(dx, dy, dz));
      body.rotation.set(0.1, 0, 0.2);
      body.position.y = 0.55;
      limb.reach(body.position, body.quaternion, to);
      root.updateMatrixWorld(true);
      expect(foot.getWorldPosition(new THREE.Vector3()).distanceTo(to)).toBeLessThan(0.02);
      expect(shin.getWorldPosition(new THREE.Vector3()).y).toBeGreaterThan(to.y + 0.3);
    }
  });

  it('stretches no further than it goes', () => {
    const { root, body, limb, foot } = build();
    limb.reach(body.position, body.quaternion, new THREE.Vector3(30, 0, 30));
    root.updateMatrixWorld(true);
    expect(foot.getWorldPosition(new THREE.Vector3()).length()).toBeLessThan(5);
  });
});
