import type { PetState, World } from '../../core/types';
import type { BehaviorCategory, BehaviorPlugin } from './types';
import { AERIAL_BEHAVIORS } from './aerial';
import { GROUND_BEHAVIORS } from './ground';
import { INTERACTION_BEHAVIORS } from './interaction';
import { REACTION_BEHAVIORS } from './reactions';

export * from './types';
export { GROUND_BEHAVIORS } from './ground';
export { AERIAL_BEHAVIORS } from './aerial';

export const BEHAVIORS: BehaviorPlugin[] = [...GROUND_BEHAVIORS, ...AERIAL_BEHAVIORS, ...INTERACTION_BEHAVIORS, ...REACTION_BEHAVIORS];

const MAP = new Map<string, BehaviorPlugin>(BEHAVIORS.map((b) => [b.id, b]));

export function hasBehavior(id: string): boolean {
  return MAP.has(id);
}

export function getBehavior(id: string): BehaviorPlugin {
  return MAP.get(id) ?? MAP.get('idle_stand')!;
}

const PERSONALITY_WEIGHTS: Record<string, Record<string, number>> = {
  troublemaker: { wall_climb: 3, window_hop: 1.6, super_bounce: 1.5, balloon: 1.4, window_nap: 0.15, idle_stand: 0.7 },
  lazy: { window_nap: 4.5, idle_stand: 1.8, wall_climb: 0.15, window_hop: 0.25, super_bounce: 0.5, propeller: 0.5 },
  clingy: { follow_cursor: 3, idle_stand: 1.3, wall_climb: 0.4, super_bounce: 0.7 },
};

export function personalityMultiplier(pet: PetState, id: string): number {
  const table = PERSONALITY_WEIGHTS[pet.personality];
  return table && table[id] !== undefined ? table[id] : 1;
}

function baseWeight(b: BehaviorPlugin, pet: PetState, world: World): number {
  const w = typeof b.weight === 'function' ? b.weight(pet, world) : b.weight;
  return w * personalityMultiplier(pet, b.id);
}

export interface PickOptions {
  category?: BehaviorCategory | BehaviorCategory[];
  ids?: string[];
  exclude?: string[];
}

export function pickWeighted(pet: PetState, world: World, rng: () => number, opts: PickOptions = {}): BehaviorPlugin | null {
  const cats = opts.category ? (Array.isArray(opts.category) ? opts.category : [opts.category]) : null;
  let total = 0;
  const cands: { b: BehaviorPlugin; w: number }[] = [];
  for (const b of BEHAVIORS) {
    if (cats && !cats.includes(b.category)) continue;
    if (opts.ids && !opts.ids.includes(b.id)) continue;
    if (opts.exclude && opts.exclude.includes(b.id)) continue;
    const w = baseWeight(b, pet, world);
    if (w <= 0) continue;
    if (!b.canEnter(pet, world)) continue;
    total += w;
    cands.push({ b, w });
  }
  if (!cands.length) return null;
  let roll = rng() * total;
  for (const c of cands) {
    roll -= c.w;
    if (roll <= 0) return c.b;
  }
  return cands[cands.length - 1].b;
}

/** Pick an aerial flourish: upward launch favors balloons/propellers, falling favors parachutes. */
export function pickAerial(pet: PetState, world: World, rng: () => number, upward: boolean): BehaviorPlugin {
  if (pet.lockedAerial) {
    const locked = MAP.get(pet.lockedAerial);
    if (locked && locked.category === 'aerial' && locked.canEnter(pet, world)) return locked;
  }
  const table = upward
    ? { balloon: 2.4, propeller: 2.2, super_bounce: 1.6, parachute: 0.7, glass_splat: 0.4 }
    : { parachute: 3, glass_splat: 1.3, propeller: 1, balloon: 0.9, super_bounce: 0.7 };
  let total = 0;
  const cands: { b: BehaviorPlugin; w: number }[] = [];
  for (const b of AERIAL_BEHAVIORS) {
    const w = (table[b.id as keyof typeof table] ?? 0) * personalityMultiplier(pet, b.id);
    if (w <= 0 || !b.canEnter(pet, world)) continue;
    total += w;
    cands.push({ b, w });
  }
  if (!cands.length) return getBehavior('parachute');
  let roll = rng() * total;
  for (const c of cands) {
    roll -= c.w;
    if (roll <= 0) return c.b;
  }
  return cands[cands.length - 1].b;
}
