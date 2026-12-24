import { removeBorderBackground, toImageData, type RGBAImage } from './floodfill';
import { tightBBox, unionBox, type Box } from './normalize';

export interface ProcessedImage {
  dataUrl: string;
  naturalW: number;
  naturalH: number;
  croppedW: number;
  croppedH: number;
  isGif: boolean;
  frames: number;
  removed: number;
}

const MAX_EDGE = 256;

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(new Error('read failed'));
    fr.readAsDataURL(blob);
  });
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image decode failed'));
    img.src = src;
  });
}

export function fitCanvas(w: number, h: number): { canvas: HTMLCanvasElement; scale: number } {
  const s = Math.min(1, MAX_EDGE / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * s));
  canvas.height = Math.max(1, Math.round(h * s));
  return { canvas, scale: s };
}

export function readRGBA(canvas: HTMLCanvasElement): RGBAImage {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('no 2d context');
  const id = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { data: id.data, width: canvas.width, height: canvas.height };
}

/** Union bounding box across GIF / WebP frames (prevents frame-to-frame jitter after trim). */
export async function computeUnionBBox(blob: Blob): Promise<Box | null> {
  const ImageDecoderCtor = (globalThis as unknown as { ImageDecoder?: typeof ImageDecoder }).ImageDecoder;
  if (!ImageDecoderCtor) return null;
  try {
    const decoder = new ImageDecoderCtor({ data: await blob.arrayBuffer(), type: blob.type || 'image/gif' });
    await decoder.tracks.ready;
    const track = decoder.tracks.selectedTrack;
    const total = Math.min(track?.frameCount ?? 1, 40);
    let union: Box | null = null;
    let firstW = 0;
    let firstH = 0;
    for (let i = 0; i < total; i++) {
      const { image } = await decoder.decode({ frameIndex: i });
      firstW = image.displayWidth;
      firstH = image.displayHeight;
      const { canvas, scale } = fitCanvas(firstW, firstH);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) break;
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const box = tightBBox({ data: ctx.getImageData(0, 0, canvas.width, canvas.height).data, width: canvas.width, height: canvas.height });
      if (box) {
        const scaled = { x: box.x / scale, y: box.y / scale, w: box.w / scale, h: box.h / scale };
        union = unionBox(union, scaled);
      }
      image.close();
    }
    decoder.close();
    return union;
  } catch {
    return null;
  }
}

/**
 * Full import pipeline for a dropped/pasted image:
 * flood-fill border background -> tight trim -> PNG data URL (max edge 256).
 */
export async function processImageBlob(
  blob: Blob,
  opts: { removeBg: boolean; tolerance: number },
): Promise<ProcessedImage> {
  const isGif = /gif/i.test(blob.type);
  const dataUrl = await blobToDataUrl(blob);
  const img = await loadImage(dataUrl);
  const nw = img.naturalWidth || img.width;
  const nh = img.naturalHeight || img.height;

  if (isGif) {
    const box = await computeUnionBBox(blob);
    return {
      dataUrl,
      naturalW: nw,
      naturalH: nh,
      croppedW: box ? Math.round(box.w) : nw,
      croppedH: box ? Math.round(box.h) : nh,
      isGif: true,
      frames: 0,
      removed: 0,
    };
  }

  const { canvas, scale } = fitCanvas(nw, nh);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('no 2d context');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const src: RGBAImage = {
    data: ctx.getImageData(0, 0, canvas.width, canvas.height).data,
    width: canvas.width,
    height: canvas.height,
  };
  const res = removeBorderBackground(src, { tolerance: opts.tolerance, feather: true, enabled: opts.removeBg });
  const box = tightBBox(res) ?? { x: 0, y: 0, w: canvas.width, h: canvas.height };

  const outCanvas = document.createElement('canvas');
  outCanvas.width = box.w;
  outCanvas.height = box.h;
  const octx = outCanvas.getContext('2d');
  if (!octx) throw new Error('no 2d context');
  octx.putImageData(toImageData(res), -box.x, -box.y);

  return {
    dataUrl: outCanvas.toDataURL('image/png'),
    naturalW: outCanvas.width,
    naturalH: outCanvas.height,
    croppedW: Math.round(box.w / scale),
    croppedH: Math.round(box.h / scale),
    isGif: false,
    frames: 1,
    removed: res.removed,
  };
}
