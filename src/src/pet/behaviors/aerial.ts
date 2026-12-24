import type { BehaviorPlugin } from './types';
import { settle } from './ground';
import { clamp } from './util';

function inkColor(): string {
  return '#1E1E24';
}

const parachute: BehaviorPlugin = {
  id: 'parachute',
  category: 'aerial',
  weight: 3,
  ownsPhysics: true,
  canEnter: (pet) => !pet.grounded,
  onEnter: (pet, _world, _api) => {
    pet.bd.landed = 0;
    pet.vy = Math.min(pet.vy, 140);
    pet.vx *= 0.4;
    pet.anim = 'fall';
  },
  onTick: (pet, world, dt, api) => {
    if (pet.bd.landed > 0) {
      pet.bd.landed += dt;
      if (pet.bd.landed > 0.32) api.endBehavior(pet);
      return;
    }
    const prevY = pet.y;
    pet.vy = Math.min(pet.vy + 420 * dt, 92);
    pet.vx = Math.sin(world.time * 2.2 + pet.colorSeed) * 46;
    pet.x = clamp(pet.x + pet.vx * dt, pet.w / 2, world.width - pet.w / 2);
    pet.y += pet.vy * dt;
    pet.rot = Math.sin(world.time * 2.2 + pet.colorSeed) * 0.1;
    if (settle(pet, world, prevY)) {
      pet.bd.landed = 0.001;
      pet.rot = 0;
      pet.sx = 1.22;
      pet.sy = 0.78;
    }
  },
  onExit: (pet) => {
    pet.rot = 0;
  },
  drawOverlay: (ctx, pet) => {
    if (pet.bd.landed > 0) return;
    const cx = pet.x;
    const cy = pet.y - pet.h - 26;
    const r = pet.w * 0.5;
    ctx.save();
    ctx.strokeStyle = inkColor();
    ctx.lineWidth = 2;
    ctx.fillStyle = '#FF6B4A';
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // canopy ribs
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.45, cy);
    ctx.quadraticCurveTo(cx - r * 0.2, cy - r * 0.9, cx, cy - r);
    ctx.moveTo(cx + r * 0.45, cy);
    ctx.quadraticCurveTo(cx + r * 0.2, cy - r * 0.9, cx, cy - r);
    ctx.stroke();
    // ropes
    ctx.beginPath();
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx - pet.w * 0.22, pet.y - pet.h + 4);
    ctx.moveTo(cx + r, cy);
    ctx.lineTo(cx + pet.w * 0.22, pet.y - pet.h + 4);
    ctx.stroke();
    ctx.restore();
  },
};

const balloon: BehaviorPlugin = {
  id: 'balloon',
  category: 'aerial',
  weight: 2.4,
  ownsPhysics: true,
  canEnter: (pet) => !pet.grounded,
  onEnter: (pet, _world, api) => {
    pet.vy = -70;
    pet.vx = 0;
    pet.anim = 'fall';
    pet.bd.phase = 0;
    api.sayRandom(pet, 'happy', 1.2);
  },
  onTick: (pet, world, dt, api) => {
    pet.vy = -68 + Math.sin(world.time * 1.7 + pet.colorSeed) * 14;
    pet.vx = Math.sin(world.time * 1.2 + pet.colorSeed) * 38;
    pet.x = clamp(pet.x + pet.vx * dt, pet.w / 2, world.width - pet.w / 2);
    pet.y += pet.vy * dt;
    pet.rot = Math.sin(world.time * 1.5 + pet.colorSeed) * 0.08;
    if (pet.y < 46 + pet.h || pet.bt > 14) {
      // pops at the ceiling -> falls normally
      pet.vy = 120;
      pet.rot = 0;
      api.say(pet, '!', 'alert', 0.8);
      api.endBehavior(pet);
    }
  },
  onExit: (pet) => {
    pet.rot = 0;
  },
  drawOverlay: (ctx, pet) => {
    const cx = pet.x;
    const cy = pet.y - pet.h - 30;
    const rx = pet.w * 0.3;
    const ry = pet.h * 0.32;
    const palette = ['#FFD43B', '#38D9A9', '#FF6B4A', '#748FFC'];
    ctx.save();
    ctx.strokeStyle = inkColor();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy + ry);
    ctx.quadraticCurveTo(cx + 8, cy + ry + 16, cx, pet.y - pet.h + 2);
    ctx.stroke();
    ctx.fillStyle = palette[Math.floor(pet.colorSeed * palette.length) % palette.length];
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.35, cy - ry * 0.35, rx * 0.18, ry * 0.22, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },
};

const propeller: BehaviorPlugin = {
  id: 'propeller',
  category: 'aerial',
  weight: 2,
  ownsPhysics: true,
  canEnter: (pet) => !pet.grounded,
  onEnter: (pet) => {
    pet.vy = -55;
    pet.anim = 'fall';
    pet.bd.spin = 0;
  },
  onTick: (pet, world, dt, api) => {
    const prevY = pet.y;
    pet.vy = -50 + Math.sin(world.time * 3 + pet.colorSeed) * 12;
    pet.vx = pet.facing * 72 + Math.sin(world.time * 1.4 + pet.colorSeed) * 24;
    pet.x += pet.vx * dt;
    if (pet.x < pet.w / 2) {
      pet.x = pet.w / 2;
      pet.facing = 1;
    } else if (pet.x > world.width - pet.w / 2) {
      pet.x = world.width - pet.w / 2;
      pet.facing = -1;
    }
    pet.y += pet.vy * dt;
    pet.rot = Math.sin(world.time * 4 + pet.colorSeed) * 0.06;
    pet.bd.spin += dt * 26;
    if (pet.y < 52) pet.vy = 70;
    if (settle(pet, world, prevY) || pet.bt > 12) {
      pet.rot = 0;
      api.endBehavior(pet);
    }
  },
  onExit: (pet) => {
    pet.rot = 0;
  },
  drawOverlay: (ctx, pet) => {
    const cx = pet.x;
    const cy = pet.y - pet.h - 4;
    ctx.save();
    ctx.strokeStyle = inkColor();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy - 12);
    ctx.stroke();
    ctx.translate(cx, cy - 12);
    ctx.rotate(pet.bd.spin);
    ctx.fillStyle = '#38D9A9';
    for (let i = 0; i < 3; i++) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.ellipse(14, 0, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  },
};

const super_bounce: BehaviorPlugin = {
  id: 'super_bounce',
  category: 'aerial',
  weight: 1.5,
  ownsPhysics: true,
  canEnter: (pet) => !pet.grounded,
  onEnter: (pet, _world, api) => {
    const angle = api.rng() * Math.PI * 2;
    const speed = 380 + api.rng() * 120;
    pet.vx = Math.cos(angle) * speed;
    pet.vy = Math.sin(angle) * speed * 0.7 - 80;
    pet.bd.energy = 1;
    pet.anim = 'run';
  },
  onTick: (pet, world, dt, api) => {
    pet.bd.energy -= dt * 0.24;
    if (pet.bd.energy <= 0) {
      pet.rot = 0;
      api.endBehavior(pet);
      return;
    }
    pet.x += pet.vx * dt;
    pet.y += pet.vy * dt;
    pet.rot += dt * 7 * (pet.vx >= 0 ? 1 : -1);
    const half = pet.w / 2;
    if (pet.x < half) {
      pet.x = half;
      pet.vx = Math.abs(pet.vx) * 0.92;
      pet.sx = 1.2;
      pet.sy = 0.84;
    } else if (pet.x > world.width - half) {
      pet.x = world.width - half;
      pet.vx = -Math.abs(pet.vx) * 0.92;
      pet.sx = 1.2;
      pet.sy = 0.84;
    }
    if (pet.y < pet.h * 0.5) {
      pet.y = pet.h * 0.5;
      pet.vy = Math.abs(pet.vy) * 0.92;
      pet.sx = 1.2;
      pet.sy = 0.84;
    }
    if (pet.vy > 0) {
      for (const p of world.platforms) {
        if (pet.x >= p.x1 && pet.x <= p.x2 && pet.y >= p.y && pet.y - pet.vy * dt <= p.y + 1) {
          pet.y = p.y;
          pet.vy = -Math.abs(pet.vy) * 0.88;
          pet.sx = 1.24;
          pet.sy = 0.76;
          break;
        }
      }
      if (pet.y > world.height) {
        pet.y = world.height;
        pet.vy = -Math.abs(pet.vy) * 0.88;
      }
    }
    if (pet.bt > 5) {
      pet.rot = 0;
      api.endBehavior(pet);
    }
  },
  onExit: (pet) => {
    pet.rot = 0;
  },
};

const glass_splat: BehaviorPlugin = {
  id: 'glass_splat',
  category: 'aerial',
  weight: 1.2,
  ownsPhysics: true,
  canEnter: (pet) => !pet.grounded,
  onEnter: (pet, world) => {
    const side = pet.x < world.width / 2 ? -1 : 1;
    pet.bd.side = side;
    pet.x = side < 0 ? pet.w * 0.42 : world.width - pet.w * 0.42;
    pet.vy = 55;
    pet.vx = 0;
    pet.anim = 'fall';
  },
  onTick: (pet, world, dt, api) => {
    const prevY = pet.y;
    pet.vy = Math.min(pet.vy + 110 * dt, 135);
    pet.y += pet.vy * dt;
    pet.sx = 0.78;
    pet.sy = 1.24;
    pet.rot = pet.bd.side * 0.05;
    if (settle(pet, world, prevY)) {
      pet.rot = 0;
      api.endBehavior(pet);
    }
  },
  onExit: (pet) => {
    pet.rot = 0;
  },
  drawOverlay: (ctx, pet) => {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pet.x - pet.w * 0.3, pet.y - pet.h * 0.7);
    ctx.lineTo(pet.x - pet.w * 0.1, pet.y - pet.h * 0.95);
    ctx.moveTo(pet.x + pet.w * 0.2, pet.y - pet.h * 0.5);
    ctx.lineTo(pet.x + pet.w * 0.32, pet.y - pet.h * 0.78);
    ctx.stroke();
    ctx.restore();
  },
};

export const AERIAL_BEHAVIORS: BehaviorPlugin[] = [parachute, balloon, propeller, super_bounce, glass_splat];
