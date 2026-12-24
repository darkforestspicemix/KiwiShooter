import { describe, expect, it } from 'vitest';
import { edgeMarker, homeMarker } from '../src/systems/offscreen';

const view = { x: 1000, y: 500, width: 800, height: 600 }; // centre (1400, 800)

describe('edgeMarker', () => {
  it('is null for on-screen targets', () => {
    expect(edgeMarker(view, { x: 1400, y: 800 }, 20)).toBeNull();
    expect(edgeMarker(view, { x: 1000, y: 500 }, 20)).toBeNull();
  });
  it('sits on the right edge for a target straight right', () => {
    const m = edgeMarker(view, { x: 3000, y: 800 }, 20)!;
    expect(m.x).toBeCloseTo(1780);
    expect(m.y).toBeCloseTo(800);
    expect(m.angle).toBeCloseTo(0);
  });
  it('sits on the top edge for a target far above', () => {
    const m = edgeMarker(view, { x: 1400, y: -2000 }, 20)!;
    expect(m.y).toBeCloseTo(520);
    expect(m.x).toBeCloseTo(1400);
  });
  it('stays inside the inset rectangle for diagonal targets', () => {
    for (const t of [{ x: 5000, y: 4000 }, { x: -3000, y: 900 }, { x: 1500, y: 9000 }, { x: 0, y: 0 }]) {
      const m = edgeMarker(view, t, 20)!;
      expect(m.x).toBeGreaterThanOrEqual(1020 - 1e-9);
      expect(m.x).toBeLessThanOrEqual(1780 + 1e-9);
      expect(m.y).toBeGreaterThanOrEqual(520 - 1e-9);
      expect(m.y).toBeLessThanOrEqual(1080 + 1e-9);
      // And it lies on the line from the centre toward the target.
      expect(Math.atan2(m.y - 800, m.x - 1400)).toBeCloseTo(Math.atan2(t.y - 800, t.x - 1400));
    }
  });
});

describe('homeMarker', () => {
  const middle = { x: 1400, y: 800 };

  it('floats above a place in view and points down at it', () => {
    const m = homeMarker(view, middle);
    expect(m.x).toBeCloseTo(1400);
    expect(m.y).toBeLessThan(middle.y - 40);
    expect(m.angle).toBeCloseTo(Math.PI / 2);
  });

  it('points the right way from anywhere, and stays clear of the readouts', () => {
    for (const t of [{ x: 5000, y: 800 }, { x: -3000, y: 900 }, { x: 1500, y: 9000 }, { x: 1300, y: -4000 }, { x: 4000, y: 3000 }]) {
      const m = homeMarker(view, t);
      expect(m.y).toBeGreaterThanOrEqual(view.y + 130 - 1e-9);
      expect(m.y).toBeLessThanOrEqual(view.y + view.height - 130 + 1e-9);
      expect(m.x).toBeGreaterThanOrEqual(view.x + 70 - 1e-9);
      expect(m.x).toBeLessThanOrEqual(view.x + view.width - 70 + 1e-9);
      expect(m.angle).toBeCloseTo(Math.atan2(t.y - m.y, t.x - m.x));
    }
  });

  it('never jumps as the place moves out of view', () => {
    let last = homeMarker(view, { x: middle.x, y: 830 });
    for (let x = middle.x; x < 3000; x += 5) {
      const m = homeMarker(view, { x, y: 830 });
      expect(Math.hypot(m.x - last.x, m.y - last.y)).toBeLessThan(6);
      last = m;
    }
  });
});
