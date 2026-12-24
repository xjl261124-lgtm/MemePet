import type { RGBAImage } from './floodfill';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface NormalizeOptions {
  target?: number;
  min?: number;
  max?: number;
  scale?: number;
}

export const TARGET_VISUAL_EDGE = 76;
export const MAX_EDGE = 96;
export const MIN_EDGE = 40;
export const ALPHA_THRESHOLD = 15;

/** Bounding box of every pixel with alpha > threshold (null when fully transparent). */
export function tightBBox(img: RGBAImage, alphaThreshold = ALPHA_THRESHOLD): Box | null {
  const { data, width: w, height: h } = img;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

export function unionBox(a: Box | null, b: Box | null): Box | null {
  if (!a) return b;
  if (!b) return a;
  const x1 = Math.min(a.x, b.x);
  const y1 = Math.min(a.y, b.y);
  const x2 = Math.max(a.x + a.w, b.x + b.w);
  const y2 = Math.max(a.y + a.h, b.y + b.h);
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

/**
 * Visual-area normalization: scale so sqrt(w*h) ~= target, then clamp.
 * Aspect ratio is always preserved (never stretched into a square).
 */
export function normalizeDimensions(w: number, h: number, opts: NormalizeOptions = {}): { w: number; h: number } {
  const target = opts.target ?? TARGET_VISUAL_EDGE;
  const min = opts.min ?? MIN_EDGE;
  const max = opts.max ?? MAX_EDGE;
  const scale = opts.scale ?? 1;
  if (w <= 0 || h <= 0) return { w: 0, h: 0 };
  let s = target / Math.sqrt(w * h);
  let ow = w * s;
  let oh = h * s;
  // Bounds can only both hold up to a 2.4:1 aspect ratio. When they conflict
  // (very wide / very tall sprites) the max edge wins, so a single pet can
  // never dominate the screen.
  const big = Math.max(ow, oh);
  const small = Math.min(ow, oh);
  if (big > max) {
    const f = max / big;
    ow *= f;
    oh *= f;
  } else if (small < min) {
    const f = min / small;
    ow *= f;
    oh *= f;
  }
  return { w: Math.max(1, Math.round(ow * scale)), h: Math.max(1, Math.round(oh * scale)) };
}

/** Scale factor that maps a natural-size sprite to its normalized on-screen size. */
export function normalizeScale(w: number, h: number, opts: NormalizeOptions = {}): number {
  const n = normalizeDimensions(w, h, { ...opts, scale: 1 });
  if (w <= 0 || h <= 0) return 1;
  return n.w / w;
}
