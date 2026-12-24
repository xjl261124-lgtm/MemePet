import { detectLang } from './i18n';
import { busPost } from './bus';
import type { AppState, PetConfig, Settings } from './types';

const STORAGE_KEY = 'memepet.state.v1';

export const DEFAULT_SETTINGS: Settings = {
  lang: 'en-US',
  theme: 'auto',
  scale: 1,
  tolerance: 28,
  autoRemoveBg: true,
  bossHidden: false,
  fullscreenHide: true,
  typingAvoid: false,
};

export function defaultPets(): PetConfig[] {
  return [
    {
      id: 'pet-ferris',
      name: 'Ferris',
      spriteId: 'ferris',
      personality: 'troublemaker',
      lines: ['Let\'s go!', 'Rustacean time!'],
      visible: true,
      lockedAerial: null,
    },
    {
      id: 'pet-duck',
      name: 'Duck',
      spriteId: 'vp-duck',
      personality: 'clingy',
      lines: ['Quack!', 'Following you...'],
      visible: true,
      lockedAerial: null,
    },
  ];
}

export function defaultState(): AppState {
  return {
    settings: { ...DEFAULT_SETTINGS, lang: detectLang() },
    pets: defaultPets(),
  };
}

let cache: AppState | null = null;
const listeners = new Set<(s: AppState) => void>();

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function sanitizeSettings(raw: Partial<Settings> | undefined): Settings {
  const s = { ...DEFAULT_SETTINGS, ...(raw ?? {}) };
  s.scale = clamp(Number(s.scale) || 1, 0.6, 1.8);
  s.tolerance = clamp(Math.round(Number(s.tolerance) || 28), 5, 80);
  if (!['auto', 'light', 'dark'].includes(s.theme)) s.theme = 'auto';
  return s;
}

function sanitizePets(raw: unknown): PetConfig[] {
  if (!Array.isArray(raw)) return defaultPets();
  const out: PetConfig[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Partial<PetConfig>;
    if (!p.id || !p.spriteId) continue;
    out.push({
      id: String(p.id),
      name: String(p.name ?? 'Pet'),
      spriteId: String(p.spriteId),
      personality: p.personality === 'lazy' || p.personality === 'clingy' ? p.personality : 'troublemaker',
      lines: Array.isArray(p.lines) ? p.lines.map(String).filter(Boolean).slice(0, 20) : [],
      visible: p.visible !== false,
      lockedAerial: typeof p.lockedAerial === 'string' ? p.lockedAerial : null,
    });
    if (out.length >= 24) break;
  }
  return out;
}

export function loadState(): AppState {
  if (cache) return cache;
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      cache = { settings: sanitizeSettings(parsed.settings), pets: sanitizePets(parsed.pets) };
      return cache;
    }
  } catch {
    /* fall through to defaults */
  }
  cache = defaultState();
  return cache;
}

export function getState(): AppState {
  return loadState();
}

function persist(next: AppState): void {
  cache = next;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* storage full or unavailable */
  }
  listeners.forEach((l) => l(next));
  busPost({ type: 'state-changed' });
}

export function subscribeState(fn: (s: AppState) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function updateSettings(patch: Partial<Settings>): AppState {
  const cur = loadState();
  const next = { ...cur, settings: sanitizeSettings({ ...cur.settings, ...patch }) };
  persist(next);
  return next;
}

export function setPets(pets: PetConfig[]): AppState {
  const cur = loadState();
  const next = { ...cur, pets: sanitizePets(pets) };
  persist(next);
  return next;
}

export function addPet(cfg: Omit<PetConfig, 'id'> & { id?: string }): AppState {
  const cur = loadState();
  const id = cfg.id ?? `pet-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4).toString(36)}`;
  return setPets([...cur.pets, { ...cfg, id }]);
}

export function updatePet(id: string, patch: Partial<PetConfig>): AppState {
  const cur = loadState();
  return setPets(cur.pets.map((p) => (p.id === id ? { ...p, ...patch, id: p.id } : p)));
}

export function removePet(id: string): AppState {
  const cur = loadState();
  return setPets(cur.pets.filter((p) => p.id !== id));
}

export function resetSettings(): AppState {
  const cur = loadState();
  const next = { ...cur, settings: { ...DEFAULT_SETTINGS, lang: cur.settings.lang } };
  persist(next);
  return next;
}
