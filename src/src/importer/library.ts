import type { LibraryItem, SpriteDef } from '../core/types';
import { normalizeDimensions } from './normalize';

const LIB_KEY = 'memepet.library.v1';

export function listLibrary(): LibraryItem[] {
  try {
    const raw = localStorage.getItem(LIB_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? (arr as LibraryItem[]) : [];
  } catch {
    return [];
  }
}

function persist(items: LibraryItem[]): void {
  try {
    localStorage.setItem(LIB_KEY, JSON.stringify(items));
  } catch {
    /* quota */
  }
}

export function saveLibraryItem(item: LibraryItem): LibraryItem[] {
  const cur = listLibrary().filter((x) => x.id !== item.id);
  cur.unshift(item);
  persist(cur.slice(0, 60));
  return listLibrary();
}

export function removeLibraryItem(id: string): LibraryItem[] {
  const next = listLibrary().filter((x) => x.id !== id);
  persist(next);
  return next;
}

export function customSpriteId(libraryId: string): string {
  return `custom:${libraryId}`;
}

export function libraryIdFromSprite(spriteId: string): string | null {
  return spriteId.startsWith('custom:') ? spriteId.slice('custom:'.length) : null;
}

export function spriteDefFromLibrary(item: LibraryItem): SpriteDef {
  const frame = item.dataUrl;
  return {
    id: customSpriteId(item.id),
    name: item.name,
    builtin: false,
    frames: { idle: frame, walk: frame, run: frame, swipe: frame, lie: frame, fall: frame, drag: frame },
    pixelated: false,
    naturalW: item.naturalW,
    naturalH: item.naturalH,
  };
}

export function normalizedSizeFor(naturalW: number, naturalH: number, scale: number): { w: number; h: number } {
  return normalizeDimensions(naturalW, naturalH, { scale });
}
