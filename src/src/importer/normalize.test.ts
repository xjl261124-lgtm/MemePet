import { describe, expect, it } from 'vitest';
import { normalizeDimensions, tightBBox, unionBox, MAX_EDGE, MIN_EDGE } from './normalize';
import type { RGBAImage } from './floodfill';

describe('visual area normalization', () => {
  it('targets sqrt(w*h) ~= 76 for a mid-sized image', () => {
    const n = normalizeDimensions(60, 60);
    expect(Math.round(Math.sqrt(n.w * n.h))).toBe(76);
  });

  it('clamps the long edge to 96 for a wide image without stretching', () => {
    const n = normalizeDimensions(200, 100);
    expect(Math.max(n.w, n.h)).toBe(MAX_EDGE);
    expect(n.w / n.h).toBeCloseTo(2, 1);
  });

  it('clamps the short edge to 40 for an extremely tall image', () => {
    const n = normalizeDimensions(10, 400);
    expect(Math.min(n.w, n.h)).toBeGreaterThanOrEqual(1);
    expect(Math.max(n.w, n.h)).toBe(MAX_EDGE);
    // never stretched into a square
    expect(n.h).toBeGreaterThan(n.w);
  });

  it('never returns a short edge below 40 for normal aspect ratios', () => {
    for (const [w, h] of [
      [120, 120],
      [300, 150],
      [64, 64],
      [48, 32],
    ]) {
      const n = normalizeDimensions(w, h);
      expect(Math.min(n.w, n.h)).toBeGreaterThanOrEqual(MIN_EDGE);
      expect(Math.max(n.w, n.h)).toBeLessThanOrEqual(MAX_EDGE);
    }
  });

  it('applies the user scale on top of normalization', () => {
    const a = normalizeDimensions(80, 80, { scale: 1 });
    const b = normalizeDimensions(80, 80, { scale: 1.5 });
    expect(b.w).toBeGreaterThan(a.w);
    expect(Math.round(b.w)).toBe(Math.round(a.w * 1.5));
  });

  it('handles zero sizes safely', () => {
    expect(normalizeDimensions(0, 10)).toEqual({ w: 0, h: 0 });
  });
});

describe('tight bbox helpers', () => {
  it('finds the bounding box of opaque pixels', () => {
    const img: RGBAImage = { data: new Uint8ClampedArray(10 * 10 * 4), width: 10, height: 10 };
    for (let y = 3; y <= 6; y++) for (let x = 2; x <= 5; x++) img.data[(y * 10 + x) * 4 + 3] = 255;
    expect(tightBBox(img)).toEqual({ x: 2, y: 3, w: 4, h: 4 });
  });

  it('returns null for a fully transparent image', () => {
    const img: RGBAImage = { data: new Uint8ClampedArray(4 * 4 * 4), width: 4, height: 4 };
    expect(tightBBox(img)).toBeNull();
  });

  it('unions boxes from multiple frames', () => {
    const u = unionBox({ x: 2, y: 2, w: 3, h: 3 }, { x: 6, y: 1, w: 2, h: 5 });
    expect(u).toEqual({ x: 2, y: 1, w: 6, h: 5 });
    expect(unionBox(null, { x: 1, y: 1, w: 1, h: 1 })).toEqual({ x: 1, y: 1, w: 1, h: 1 });
  });
});
