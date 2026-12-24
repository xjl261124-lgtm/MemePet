import type { PetState, World } from '../../core/types';
import type { BehaviorPlugin } from './types';
import { clamp, landOnFloor, landOnPlatforms, platformById, platformsUnder, walkAlongPlatform } from './util';

const idle_stand: BehaviorPlugin = {
  id: 'idle_stand',
  category: 'ground',
  weight: 1.2,
  canEnter: (pet) => pet.grounded,
  onEnter: (pet, _world, api) => {
    pet.bd.dur = 1.4 + api.rng() * 2.0;
    pet.anim = 'idle';
  },
  onTick: (pet, _world, _dt, api) => {
    if (api.rng() < 0.002) pet.facing = pet.facing === 1 ? -1 : 1;
    if (pet.bt > pet.bd.dur) api.endBehavior(pet);
  },
  anim: 'idle',
};

function makeWalk(id: string, kind: 'taskbar' | 'window', weight: number, baseSpeed: number): BehaviorPlugin {
  return {
    id,
    category: 'ground',
    weight,
    canEnter: (pet, world) => {
      if (!pet.grounded) return false;
      const plat = platformById(world, pet.platformId);
      return !!plat && plat.kind === kind;
    },
    onEnter: (pet, _world, api) => {
      pet.bd.dur = 2.6 + api.rng() * 3.2;
      pet.bd.speed = baseSpeed + api.rng() * 30;
      pet.facing = api.rng() < 0.5 ? -1 : 1;
      pet.anim = 'walk';
    },
    onTick: (pet, world, dt, api) => {
      if (!walkAlongPlatform(pet, world, dt, pet.bd.speed)) {
        api.endBehavior(pet);
        return;
      }
      pet.anim = 'walk';
      // squash-stretch hop gait
      pet.sy = 1 + Math.sin(pet.bt * 11) * 0.05;
      pet.sx = 1 - Math.sin(pet.bt * 11) * 0.03;
      if (pet.bt > pet.bd.dur) api.endBehavior(pet);
    },
    anim: 'walk',
  };
}

const window_nap: BehaviorPlugin = {
  id: 'window_nap',
  category: 'ground',
  weight: (pet) => (pet.personality === 'lazy' ? 4.5 : 0.35),
  canEnter: (pet) => pet.grounded,
  onEnter: (pet, _world, api) => {
    pet.bd.dur = pet.personality === 'lazy' ? 8 + api.rng() * 8 : 5 + api.rng() * 5;
    pet.bd.zzz = 0;
    pet.anim = 'lie';
  },
  onTick: (pet, _world, dt, api) => {
    pet.anim = 'lie';
    pet.sy = 1 + Math.sin(pet.bt * 2.2) * 0.035;
    pet.bd.zzz += dt;
    if (pet.bd.zzz > 1.5) {
      pet.bd.zzz = 0;
      api.say(pet, 'Zzz', 'normal', 1.2);
    }
    if (pet.bt > pet.bd.dur) api.endBehavior(pet);
  },
  anim: 'lie',
  drawOverlay: (ctx, pet) => {
    const t = pet.bt;
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#1E1E24';
    for (let i = 0; i < 3; i++) {
      const p = ((t * 0.5 + i * 0.33) % 1 + 1) % 1;
      const x = pet.x + pet.w * 0.35 + p * 16;
      const y = pet.y - pet.h - 6 - p * 22;
      ctx.globalAlpha = 0.85 * (1 - p);
      ctx.fillText('z', x, y);
    }
    ctx.restore();
  },
};

const wall_climb: BehaviorPlugin = {
  id: 'wall_climb',
  category: 'ground',
  weight: (pet) => (pet.personality === 'troublemaker' ? 2.8 : 0.45),
  canEnter: (pet) => pet.grounded,
  onEnter: (pet, world, api) => {
    pet.bd.side = pet.x < world.width / 2 ? -1 : 1;
    pet.bd.phase = 0;
    pet.bd.dur = 6 + api.rng() * 4;
    pet.anim = 'walk';
  },
  onTick: (pet, world, dt, api) => {
    const side = pet.bd.side;
    if (pet.bd.phase === 0) {
      pet.facing = side as 1 | -1;
      pet.anim = 'walk';
      pet.x += side * 95 * dt;
      const wallX = side < 0 ? pet.w / 2 : world.width - pet.w / 2;
      if ((side < 0 && pet.x <= wallX + 1) || (side > 0 && pet.x >= wallX - 1)) {
        pet.x = wallX;
        pet.bd.phase = 1;
      }
      return;
    }
    // climbing
    pet.anim = 'run';
    pet.facing = side as 1 | -1;
    pet.y -= 82 * dt;
    pet.rot = side * 0.14;
    pet.sy = 1 + Math.sin(pet.bt * 12) * 0.05;
    if (pet.y < world.height * 0.16 || pet.bt > pet.bd.dur) {
      // jump off the wall
      pet.rot = 0;
      pet.grounded = false;
      pet.platformId = null;
      pet.vy = -250;
      pet.vx = -side * 190;
      api.endBehavior(pet);
    }
  },
  onExit: (pet) => {
    pet.rot = 0;
  },
};

const window_hop: BehaviorPlugin = {
  id: 'window_hop',
  category: 'ground',
  weight: 1.3,
  canEnter: (pet, world) => {
    if (!pet.grounded) return false;
    return !!pickHopTarget(pet, world);
  },
  onEnter: (pet, world, api) => {
    const target = pickHopTarget(pet, world);
    if (!target) {
      api.endBehavior(pet);
      return;
    }
    const T = 0.58;
    const tx = (target.x1 + target.x2) / 2;
    const dy = target.y - pet.y;
    pet.vx = (tx - pet.x) / T;
    pet.vy = dy / T - 0.5 * world.gravity * T;
    pet.grounded = false;
    pet.platformId = null;
    pet.hopTarget = target.id;
    pet.anim = 'run';
    pet.sx = 1.18;
    pet.sy = 0.84;
  },
  onTick: (pet, _world, _dt, api) => {
    if (pet.grounded || pet.bt > 2) api.endBehavior(pet);
  },
};

function pickHopTarget(pet: PetState, world: World) {
  const candidates = world.platforms.filter(
    (p) => p.id !== pet.platformId && p.kind !== 'floor' && p.y < pet.y - 30 && p.y > pet.y - 420 && Math.abs((p.x1 + p.x2) / 2 - pet.x) < 460,
  );
  if (!candidates.length) return null;
  candidates.sort((a, b) => Math.abs((a.x1 + a.x2) / 2 - pet.x) - Math.abs((b.x1 + b.x2) / 2 - pet.x));
  return candidates[0];
}

const follow_cursor: BehaviorPlugin = {
  id: 'follow_cursor',
  category: 'personality',
  weight: (pet) => (pet.personality === 'clingy' ? 2.6 : 0.15),
  canEnter: (pet, world) => pet.grounded && Math.abs(world.cursor.x - pet.x) > 60,
  onEnter: (pet, _world, api) => {
    pet.bd.dur = 2.4 + api.rng() * 2.2;
    pet.anim = 'walk';
  },
  onTick: (pet, world, dt, api) => {
    const dx = world.cursor.x - pet.x;
    if (Math.abs(dx) > 64) {
      pet.facing = dx > 0 ? 1 : -1;
      if (!walkAlongPlatform(pet, world, dt, 72)) {
        api.endBehavior(pet);
        return;
      }
    }
    pet.anim = 'walk';
    if (pet.bt > pet.bd.dur) api.endBehavior(pet);
  },
};

const chase_ball: BehaviorPlugin = {
  id: 'chase_ball',
  category: 'interaction',
  weight: 0,
  canEnter: (pet, world) => pet.grounded && world.ballOn && world.ball.active,
  onEnter: (pet) => {
    pet.anim = 'run';
    pet.bd.kickCd = 0;
  },
  onTick: (pet, world, dt, api) => {
    const ball = world.ball;
    if (!world.ballOn || !ball.active) {
      api.endBehavior(pet);
      return;
    }
    const dx = ball.x - pet.x;
    const plat = platformById(world, pet.platformId);
    if (!plat) {
      api.endBehavior(pet);
      return;
    }
    pet.facing = dx >= 0 ? 1 : -1;
    pet.anim = 'run';
    pet.bd.kickCd = Math.max(0, pet.bd.kickCd - dt);
    const reach = pet.w / 2 + ball.r + 6;
    if (Math.abs(dx) > reach - 4) {
      pet.x += pet.facing * 115 * dt;
      pet.x = clamp(pet.x, plat.x1 + pet.w / 2, plat.x2 - pet.w / 2);
    }
    if (Math.abs(dx) < reach && pet.bd.kickCd <= 0) {
      pet.bd.kickCd = 0.6;
      ball.vx = pet.facing * 330;
      ball.vy = -280;
      pet.sx = 1.2;
      pet.sy = 0.82;
      api.sayRandom(pet, 'happy', 1.1);
    }
    if (pet.bt > 8) api.endBehavior(pet);
  },
};

const chase_laser: BehaviorPlugin = {
  id: 'chase_laser',
  category: 'interaction',
  weight: 0,
  canEnter: (pet, world) => pet.grounded && world.laserOn,
  onEnter: (pet) => {
    pet.anim = 'run';
  },
  onTick: (pet, world, dt, api) => {
    if (!world.laserOn) {
      api.endBehavior(pet);
      return;
    }
    const plat = platformById(world, pet.platformId);
    if (!plat) {
      api.endBehavior(pet);
      return;
    }
    const dx = world.cursor.x - pet.x;
    pet.facing = dx >= 0 ? 1 : -1;
    pet.anim = 'run';
    if (Math.abs(dx) > 26) {
      pet.x = clamp(pet.x + pet.facing * 165 * dt, plat.x1 + pet.w / 2, plat.x2 - pet.w / 2);
    } else {
      // pounce!
      pet.grounded = false;
      pet.platformId = null;
      pet.vy = -420;
      pet.vx = pet.facing * 130;
      pet.sx = 1.2;
      pet.sy = 0.8;
      api.endBehavior(pet);
      return;
    }
    if (pet.bt > 9) api.endBehavior(pet);
  },
};

const recall: BehaviorPlugin = {
  id: 'recall',
  category: 'reaction',
  weight: 0,
  ownsPhysics: true,
  canEnter: () => false,
  onEnter: (pet, world) => {
    pet.bd.fromX = pet.x;
    pet.bd.fromY = pet.y;
    pet.bd.toX = world.width - 56;
    pet.bd.toY = world.height - 28;
    pet.anim = 'idle';
  },
  onTick: (pet, _world, _dt, api) => {
    const t = Math.min(1, pet.bt / 0.8);
    const e = t * t;
    pet.x = pet.bd.fromX + (pet.bd.toX - pet.bd.fromX) * e;
    pet.y = pet.bd.fromY + (pet.bd.toY - pet.bd.fromY) * e - Math.sin(t * Math.PI) * 70;
    pet.scale = 1 - 0.85 * t;
    pet.rot = t * 5;
    if (t >= 1) {
      pet.hidden = true;
      pet.scale = 1;
      pet.rot = 0;
      api.endBehavior(pet);
    }
  },
};

/** Shared aerial/ground landing helper used by custom-physics behaviors. */
export function settle(pet: PetState, world: World, prevY: number): boolean {
  if (landOnPlatforms(pet, world, prevY)) return true;
  return landOnFloor(pet, world);
}

/** Platforms under the pet (used by overlays/tests). */
export function currentPlatform(pet: PetState, world: World) {
  return platformsUnder(world, pet.x).find((p) => p.id === pet.platformId);
}

export const GROUND_BEHAVIORS: BehaviorPlugin[] = [
  idle_stand,
  makeWalk('taskbar_walk', 'taskbar', 2.0, 55),
  makeWalk('window_top_walk', 'window', 2.2, 48),
  window_nap,
  wall_climb,
  window_hop,
  follow_cursor,
  chase_ball,
  chase_laser,
  recall,
];
