import { describe, expect, it } from 'vitest';
import { detectBorderColor, removeBorderBackground, type RGBAImage } from './floodfill';

function makeCanvas(w: number, h: number, fill: [number, number, number, number]): RGBAImage {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = fill[0];
    data[i * 4 + 1] = fill[1];
    data[i * 4 + 2] = fill[2];
    data[i * 4 + 3] = fill[3];
  }
  return { data, width: w, height: h };
}

function put(img: RGBAImage, x: number, y: number, rgba: [number, number, number, number]): void {
  const i = (y * img.width + x) * 4;
  img.data[i] = rgba[0];
  img.data[i + 1] = rgba[1];
  img.data[i + 2] = rgba[2];
  img.data[i + 3] = rgba[3];
}

function alphaAt(img: RGBAImage, x: number, y: number): number {
  return img.data[(y * img.width + x) * 4 + 3];
}

describe('border flood-fill', () => {
  it('removes the outer white background but keeps the enclosed white eye', () => {
    const img = makeCanvas(11, 11, [255, 255, 255, 255]);
    // black 1px ring from (2,2) to (8,8)
    for (let x = 2; x <= 8; x++) {
      put(img, x, 2, [20, 20, 24, 255]);
      put(img, x, 8, [20, 20, 24, 255]);
    }
    for (let y = 2; y <= 8; y++) {
      put(img, 2, y, [20, 20, 24, 255]);
      put(img, 8, y, [20, 20, 24, 255]);
    }
    // interior stays white — the "eye"
    const out = removeBorderBackground(img, { tolerance: 28 });
    expect(out.bg[0]).toBeGreaterThan(240);
    // outside corners become transparent
    expect(alphaAt(out, 0, 0)).toBe(0);
    expect(alphaAt(out, 10, 10)).toBe(0);
    expect(alphaAt(out, 5, 0)).toBe(0);
    // the ring survives (its outer pixel is softened by the 1px feather)
    expect(alphaAt(out, 2, 5)).toBeGreaterThan(100);
    // the enclosed white interior must NOT be punched through
    expect(alphaAt(out, 5, 5)).toBe(255);
    expect(out.removed).toBeGreaterThan(0);
  });

  it('does nothing when disabled', () => {
    const img = makeCanvas(6, 6, [255, 255, 255, 255]);
    const out = removeBorderBackground(img, { tolerance: 28, enabled: false });
    expect(out.removed).toBe(0);
    expect(alphaAt(out, 0, 0)).toBe(255);
  });

  it('detects the dominant border colour', () => {
    const img = makeCanvas(8, 8, [12, 200, 40, 255]);
    put(img, 0, 0, [250, 250, 250, 255]);
    const bg = detectBorderColor(img);
    expect(bg[1]).toBeGreaterThan(150);
    expect(bg[0]).toBeLessThan(80);
  });

  it('respects tolerance for near-white backgrounds', () => {
    const img = makeCanvas(7, 7, [250, 248, 240, 255]);
    for (let x = 2; x <= 4; x++) for (let y = 2; y <= 4; y++) put(img, x, y, [255, 80, 60, 255]);
    const out = removeBorderBackground(img, { tolerance: 28 });
    expect(alphaAt(out, 0, 0)).toBe(0);
    expect(alphaAt(out, 3, 3)).toBe(255);
  });
});
