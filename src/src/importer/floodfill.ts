export interface RGBAImage {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export interface FloodOptions {
  tolerance: number;
  feather?: boolean;
  enabled?: boolean;
}

export interface FloodResult extends RGBAImage {
  removed: number;
  bg: [number, number, number];
}

function colorDist(r: number, g: number, b: number, bg: [number, number, number]): number {
  const dr = r - bg[0];
  const dg = g - bg[1];
  const db = b - bg[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/** Dominant opaque color along the 4 outer edges (quantized to 32-level buckets). */
export function detectBorderColor(img: RGBAImage): [number, number, number] {
  const { data, width: w, height: h } = img;
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  const visit = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    const a = data[i + 3];
    if (a < 16) return;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const cur = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    cur.n += 1;
    cur.r += r;
    cur.g += g;
    cur.b += b;
    buckets.set(key, cur);
  };
  for (let x = 0; x < w; x++) {
    visit(x, 0);
    visit(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    visit(0, y);
    visit(w - 1, y);
  }
  let best: { n: number; r: number; g: number; b: number } | null = null;
  for (const b of buckets.values()) {
    if (!best || b.n > best.n) best = b;
  }
  if (!best || best.n === 0) return [255, 255, 255];
  return [Math.round(best.r / best.n), Math.round(best.g / best.n), Math.round(best.b / best.n)];
}

/**
 * Border flood-fill background removal.
 * Only the outer connected region within `tolerance` of the border color is erased,
 * so inner whites (eye highlights, white bellies, panda faces) are never punched through.
 */
export function removeBorderBackground(src: RGBAImage, opts: FloodOptions): FloodResult {
  const { data, width: w, height: h } = src;
  const bg = detectBorderColor(src);
  const out = new Uint8ClampedArray(data);
  if (opts.enabled === false || w === 0 || h === 0) {
    return { data: out, width: w, height: h, removed: 0, bg };
  }
  const tol = Math.max(0, opts.tolerance);
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let qh = 0;
  let qt = 0;

  const tryPush = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const p = y * w + x;
    if (visited[p]) return;
    const i = p * 4;
    if (data[i + 3] === 0) {
      visited[p] = 1;
      queue[qt++] = p;
      return;
    }
    if (colorDist(data[i], data[i + 1], data[i + 2], bg) <= tol) {
      visited[p] = 1;
      queue[qt++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    tryPush(x, 0);
    tryPush(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    tryPush(0, y);
    tryPush(w - 1, y);
  }

  let removed = 0;
  while (qh < qt) {
    const p = queue[qh++];
    const x = p % w;
    const y = (p - x) / w;
    const i = p * 4;
    if (out[i + 3] !== 0) {
      out[i + 3] = 0;
      removed += 1;
    }
    tryPush(x + 1, y);
    tryPush(x - 1, y);
    tryPush(x, y + 1);
    tryPush(x, y - 1);
  }

  if (opts.feather !== false && removed > 0) {
    // 1px soft feather: opaque pixels touching a removed pixel get ~55% alpha.
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        if (visited[p]) continue;
        const i = p * 4;
        if (out[i + 3] === 0) continue;
        const touches =
          (x > 0 && visited[p - 1]) ||
          (x < w - 1 && visited[p + 1]) ||
          (y > 0 && visited[p - w]) ||
          (y < h - 1 && visited[p + w]);
        if (touches) out[i + 3] = Math.min(out[i + 3], 140);
      }
    }
  }

  return { data: out, width: w, height: h, removed, bg };
}

export function toImageData(img: RGBAImage): ImageData {
  if (typeof ImageData !== 'undefined') {
    return new ImageData(new Uint8ClampedArray(img.data), img.width, img.height);
  }
  return img as unknown as ImageData;
}

export function fromImageData(img: ImageData): RGBAImage {
  return { data: img.data, width: img.width, height: img.height };
}
