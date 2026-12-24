import type { AnimName, LibraryItem, SpriteDef } from '../core/types';
import { loadImage, processImageBlob } from '../importer/pipeline';
import { normalizeDimensions } from '../importer/normalize';
import { spriteDefFromLibrary } from '../importer/library';

import ferrisUrl from '../assets/mascots/ferris/ferris.png';
import gopherUrl from '../assets/mascots/gopher/gophercolor.png';
import tuxUrl from '../assets/mascots/tux/tux.png';
import crabIdle from '../assets/mascots/vscode-pets/media_crab_red_idle_8fps.gif';
import crabWalk from '../assets/mascots/vscode-pets/media_crab_red_walk_8fps.gif';
import crabRun from '../assets/mascots/vscode-pets/media_crab_red_run_8fps.gif';
import crabSwipe from '../assets/mascots/vscode-pets/media_crab_red_swipe_8fps.gif';
import foxIdle from '../assets/mascots/vscode-pets/media_fox_red_idle_8fps.gif';
import foxWalk from '../assets/mascots/vscode-pets/media_fox_red_walk_8fps.gif';
import foxRun from '../assets/mascots/vscode-pets/media_fox_red_run_8fps.gif';
import foxSwipe from '../assets/mascots/vscode-pets/media_fox_red_swipe_8fps.gif';
import foxLie from '../assets/mascots/vscode-pets/media_fox_red_lie_8fps.gif';
import duckIdle from '../assets/mascots/vscode-pets/media_rubber-duck_yellow_idle_8fps.gif';
import duckWalk from '../assets/mascots/vscode-pets/media_rubber-duck_yellow_walk_8fps.gif';
import duckRun from '../assets/mascots/vscode-pets/media_rubber-duck_yellow_run_8fps.gif';

export const BUILTIN_SPRITES: SpriteDef[] = [
  {
    id: 'ferris',
    name: 'Ferris',
    builtin: true,
    frames: { idle: ferrisUrl, walk: ferrisUrl, run: ferrisUrl, swipe: ferrisUrl, lie: ferrisUrl, fall: ferrisUrl, drag: ferrisUrl },
    pixelated: false,
    naturalW: 460,
    naturalH: 307,
    credit: 'Ferris the Crab — Rust community mascot (CC0)',
  },
  {
    id: 'gopher',
    name: 'Go Gopher',
    builtin: true,
    frames: { idle: gopherUrl, walk: gopherUrl, run: gopherUrl, swipe: gopherUrl, lie: gopherUrl, fall: gopherUrl, drag: gopherUrl },
    pixelated: false,
    naturalW: 3861,
    naturalH: 3861,
    credit: 'Go Gopher by Renee French (CC BY 4.0)',
  },
  {
    id: 'tux',
    name: 'Tux',
    builtin: true,
    frames: { idle: tuxUrl, walk: tuxUrl, run: tuxUrl, swipe: tuxUrl, lie: tuxUrl, fall: tuxUrl, drag: tuxUrl },
    pixelated: false,
    naturalW: 265,
    naturalH: 314,
    credit: 'Tux the Penguin by Larry Ewing (free license)',
  },
  {
    id: 'vp-crab',
    name: 'Pixel Crab',
    builtin: true,
    frames: { idle: crabIdle, walk: crabWalk, run: crabRun, swipe: crabSwipe },
    pixelated: true,
    naturalW: 150,
    naturalH: 90,
    credit: 'vscode-pets by Anthony Shaw (MIT)',
  },
  {
    id: 'vp-fox',
    name: 'Pixel Fox',
    builtin: true,
    frames: { idle: foxIdle, walk: foxWalk, run: foxRun, swipe: foxSwipe, lie: foxLie },
    pixelated: true,
    naturalW: 92,
    naturalH: 75,
    credit: 'vscode-pets by Anthony Shaw (MIT)',
  },
  {
    id: 'vp-duck',
    name: 'Pixel Duck',
    builtin: true,
    frames: { idle: duckIdle, walk: duckWalk, run: duckRun, swipe: duckIdle },
    pixelated: true,
    naturalW: 90,
    naturalH: 80,
    credit: 'vscode-pets by Anthony Shaw (MIT)',
  },
];

export interface LoadedSprite {
  id: string;
  name: string;
  def: SpriteDef;
  images: Partial<Record<AnimName, HTMLImageElement>>;
  normW: number;
  normH: number;
  pixelated: boolean;
}

const processedStaticCache = new Map<string, { dataUrl: string; w: number; h: number }>();

async function prepareStatic(url: string): Promise<{ dataUrl: string; w: number; h: number }> {
  const hit = processedStaticCache.get(url);
  if (hit) return hit;
  const res = await fetch(url);
  const blob = await res.blob();
  const out = await processImageBlob(blob, { removeBg: true, tolerance: 34 });
  const rec = { dataUrl: out.dataUrl, w: out.naturalW, h: out.naturalH };
  processedStaticCache.set(url, rec);
  return rec;
}

async function buildSprite(def: SpriteDef): Promise<LoadedSprite> {
  const images: Partial<Record<AnimName, HTMLImageElement>> = {};
  const entries = Object.entries(def.frames) as [AnimName, string][];
  for (const [anim, url] of entries) {
    if (images[anim]) continue;
    let src = url;
    if (def.builtin && !def.pixelated) {
      try {
        src = (await prepareStatic(url)).dataUrl;
      } catch {
        src = url;
      }
    }
    try {
      images[anim] = await loadImage(src);
    } catch {
      /* skip broken frame */
    }
  }
  const first = images.idle ?? Object.values(images)[0];
  const nw = first?.naturalWidth || def.naturalW;
  const nh = first?.naturalHeight || def.naturalH;
  const dims = normalizeDimensions(nw, nh, { scale: 1 });
  return { id: def.id, name: def.name, def, images, normW: dims.w, normH: dims.h, pixelated: def.pixelated };
}

let cache: Map<string, LoadedSprite> | null = null;

export async function loadAllSprites(library: LibraryItem[] = []): Promise<Map<string, LoadedSprite>> {
  if (cache) return cache;
  const map = new Map<string, LoadedSprite>();
  for (const def of BUILTIN_SPRITES) {
    map.set(def.id, await buildSprite(def));
  }
  for (const item of library) {
    const loaded = await buildSprite(spriteDefFromLibrary(item));
    map.set(loaded.id, loaded);
  }
  cache = map;
  return map;
}

export function getSprite(map: Map<string, LoadedSprite>, spriteId: string): LoadedSprite | undefined {
  return map.get(spriteId) ?? map.get('ferris');
}

/** Reset the sprite cache (used after the workshop adds/removes library items). */
export function invalidateSprites(): void {
  cache = null;
}
