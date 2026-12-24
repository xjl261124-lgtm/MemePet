import type { PetState, Platform, World } from '../../core/types';

export function platformById(world: World, id: string | null): Platform | undefined {
  if (!id) return undefined;
  return world.platforms.find((p) => p.id === id);
}

/** Platforms whose top surface contains x, sorted by y ascending (highest first). */
export function platformsUnder(world: World, x: number): Platform[] {
  return world.platforms.filter((p) => x >= p.x1 && x <= p.x2).sort((a, b) => a.y - b.y);
}

export function clampX(pet: PetState, world: World): void {
  const half = pet.w / 2;
  if (pet.x < half) pet.x = half;
  if (pet.x > world.width - half) pet.x = world.width - half;
}

/** Walk along the current platform; flips at edges. Ends the behavior when the platform vanishes. */
export function walkAlongPlatform(pet: PetState, world: World, dt: number, speed: number): boolean {
  const plat = platformById(world, pet.platformId);
  if (!plat) return false;
  const half = pet.w / 2;
  const minX = plat.x1 + half;
  const maxX = Math.max(minX, plat.x2 - half);
  pet.x += pet.facing * speed * dt;
  if (pet.x <= minX) {
    pet.x = minX;
    pet.facing = 1;
  } else if (pet.x >= maxX) {
    pet.x = maxX;
    pet.facing = -1;
  }
  return true;
}

/** Snap to a platform when the pet crosses its top surface while falling. */
export function landOnPlatforms(pet: PetState, world: World, prevY: number): Platform | null {
  if (pet.vy < 0) return null;
  let hit: Platform | null = null;
  for (const p of world.platforms) {
    if (pet.x < p.x1 || pet.x > p.x2) continue;
    if (prevY <= p.y + 1 && pet.y >= p.y) {
      if (!hit || p.y < hit.y) hit = p;
    }
  }
  if (hit) {
    pet.y = hit.y;
    pet.vy = 0;
    pet.grounded = true;
    pet.platformId = hit.id;
    pet.sx = 1.22;
    pet.sy = 0.78;
  }
  return hit;
}

/** Fallback floor landing when nothing else caught the pet. */
export function landOnFloor(pet: PetState, world: World): boolean {
  if (pet.y >= world.height) {
    pet.y = world.height;
    pet.vy = 0;
    pet.grounded = true;
    pet.platformId = 'floor';
    pet.sx = 1.22;
    pet.sy = 0.78;
    return true;
  }
  return false;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
