import { describe, expect, it } from 'vitest';
import { edgeMarker } from '../src/systems/offscreen';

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
