import { describe, expect, it } from 'vitest';
import { castOf, CHAPTERS } from '../src/config/chapters';
import { assistAim, lead, nearest } from '../src/systems/aiming';
import { AimStick, arrange, Stick, walk } from '../src/systems/touch';
import { layoutStage, MIN_HEIGHT, pageToStage } from '../src/view/stage';
import { DEFAULT_RIG, pushToGround } from '../src/view3d/coords';

const notch = { left: 0, right: 0, top: 59, bottom: 34 };

describe('stage', () => {
  it('leaves computers alone, whatever the shape of the window', () => {
    expect(layoutStage(700, 1200, false)).toMatchObject({ width: 700, height: 1200, scale: 1, turned: false });
  });
  it('is landscape on a phone held either way', () => {
    const flat = layoutStage(844, 390, true);
    const upright = layoutStage(390, 844, true);
    expect(flat.turned).toBe(false);
    expect(upright.turned).toBe(true);
    expect([upright.width, upright.height]).toEqual([flat.width, flat.height]);
    expect(flat.height).toBe(MIN_HEIGHT);
    expect(flat.width / flat.height).toBeCloseTo(844 / 390, 2);
  });
  it('does not magnify tablets', () => {
    expect(layoutStage(1024, 768, true).scale).toBe(1);
  });
  it('finds touches on a turned stage', () => {
    const s = layoutStage(390, 844, true);
    // The stage's top left corner is at the top right of an upright phone; its bottom left at the top left.
    expect(pageToStage(s, 390, 0)).toEqual({ x: 0, y: 0 });
    const low = pageToStage(s, 0, 0);
    expect(low.x).toBe(0);
    expect(low.y).toBeCloseTo(s.height, 0);
    expect(pageToStage(s, 390, 844).x).toBeCloseTo(s.width, 0);
  });
  it('turns the unsafe edges along', () => {
    const s = layoutStage(390, 844, true, notch);
    expect(s.safe.left).toBeCloseTo(59 * s.scale);
    expect(s.safe.right).toBeCloseTo(34 * s.scale);
    expect(s.safe.top).toBe(0);
  });
});

describe('sticks', () => {
  it('appears under the thumb and follows it out of reach', () => {
    const s = new Stick(100);
    expect(s.value).toEqual({ x: 0, y: 0 });
    s.press(200, 300);
    s.move(250, 300);
    expect(s.value).toEqual({ x: 0.5, y: 0 });
    s.move(500, 300);
    expect(s.value.x).toBeCloseTo(1);
    s.move(450, 300); // turning back answers at once
    expect(s.value.x).toBeCloseTo(0.5);
    s.release();
    expect(s.value).toEqual({ x: 0, y: 0 });
  });
  it('walks slowly for a small push, never faster than full speed', () => {
    expect(walk({ x: 0.1, y: 0 })).toEqual({ x: 0, y: 0 });
    const small = Math.hypot(...Object.values(walk({ x: 0.2, y: 0.1 })));
    expect(small).toBeGreaterThan(0.35);
    expect(small).toBeLessThan(0.7);
    expect(Math.hypot(...Object.values(walk({ x: 0.7, y: 0.7 })))).toBeCloseTo(1);
  });
  it('fires at the nearest on a tap, once', () => {
    const a = new AimStick(80);
    a.start(0, 0, 1000);
    expect(a.shot(1020).how).toBe('none');
    a.end(1060);
    expect(a.shot(1070).how).toBe('nearest');
    a.fired();
    expect(a.shot(1080).how).toBe('none');
  });
  it('forgets a tap the weapon never got round to', () => {
    const a = new AimStick(80);
    a.start(0, 0, 0);
    a.end(50);
    expect(a.shot(2000).how).toBe('none');
  });
  it('keeps firing at the nearest while held still', () => {
    const a = new AimStick(80);
    a.start(0, 0, 0);
    expect(a.shot(400).how).toBe('nearest');
    a.fired();
    expect(a.shot(420).how).toBe('nearest');
  });
  it('aims where it is dragged, holds fire in the middle, and does not shoot on letting go', () => {
    const a = new AimStick(80);
    a.start(0, 0, 0);
    a.move(0, -80);
    const s = a.shot(50);
    expect(s).toMatchObject({ how: 'aim', dir: { x: 0, y: -1 }, reach: 1 });
    a.move(0, -4);
    expect(a.shot(900).how).toBe('none');
    a.move(0, -60);
    a.shot(950);
    a.end(1000);
    expect(a.shot(1010).how).toBe('none');
  });
});

describe('weapon buttons', () => {
  it('swaps the picked weapon with the active one and leaves the rest in place', () => {
    let o = arrange([], 0, [0, 1, 2]);
    expect(o).toEqual([0, 1, 2]);
    o = arrange(o, 2, [0, 1, 2]);
    expect(o).toEqual([2, 1, 0]);
    o = arrange(o, 1, [0, 1, 2]);
    expect(o).toEqual([1, 2, 0]);
  });
  it('makes room for a crate weapon and closes up after it', () => {
    let o = arrange([1, 0, 2], 3, [0, 1, 2, 3]);
    expect(o[0]).toBe(3);
    expect([...o].sort()).toEqual([0, 1, 2, 3]);
    o = arrange(o, 1, [0, 1, 2]);
    expect(o[0]).toBe(1);
    expect(o).toHaveLength(3);
  });
});

describe('aim help', () => {
  const me = { x: 0, y: 0 };
  it('picks the nearest in range', () => {
    const [near, far] = [{ x: 100, y: 0 }, { x: 0, y: 300 }];
    expect(nearest(me, [far, near], 400)).toBe(near);
    expect(nearest(me, [far], 200)).toBeNull();
  });
  it('shoots ahead of something that runs', () => {
    const p = lead(me, { x: 300, y: 0 }, { x: 0, y: 100 }, 600);
    expect(p).toEqual({ x: 300, y: 50 });
  });
  it('bends a near miss toward the target, and nothing else', () => {
    const foe = { x: 300, y: 30 };
    const helped = assistAim(me, 0, [foe], 500);
    expect(helped).toBeGreaterThan(0.04);
    expect(helped).toBeLessThan(Math.atan2(30, 300));
    expect(assistAim(me, 1, [foe], 500)).toBe(1);
    expect(assistAim(me, 0, [foe], 200)).toBe(0);
    expect(Math.abs(assistAim(me, Math.PI - 0.05, [{ x: -300, y: -10 }], 500))).toBeGreaterThan(3); // across the seam
  });
  it('keeps the length of a push and stretches it up the map', () => {
    const p = pushToGround({ x: 0.5, y: 0.5 }, DEFAULT_RIG);
    expect(Math.hypot(p.x, p.y)).toBeCloseTo(Math.hypot(0.5, 0.5));
    expect(p.y).toBeGreaterThan(p.x);
    expect(pushToGround({ x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
  });
});

describe('art for phones', () => {
  it('knows who lives on each map', () => {
    expect(castOf(CHAPTERS[0])).toEqual(expect.arrayContaining(['kiwi', 'rat', 'cat', 'possum', 'dog', 'boar']));
    expect(castOf(CHAPTERS[0])).not.toContain('bighog');
  });
  it('has a light copy of every model and texture', () => {
    const names = (files: Record<string, unknown>) => Object.keys(files).map((f) => f.split('/').pop()!).filter((f) => !/^(key|icon-|portrait-|biome-)/.test(f)).sort();
    const full = names(import.meta.glob('../public/art/*.{glb,webp}', { query: '?url' }));
    expect(full.length).toBeGreaterThan(30);
    expect(names(import.meta.glob('../public/art/phone/*.{glb,webp}', { query: '?url' }))).toEqual(full);
  });
});
