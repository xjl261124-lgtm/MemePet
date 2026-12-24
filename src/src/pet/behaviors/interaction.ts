import type { BehaviorPlugin } from './types';

const pet_happy: BehaviorPlugin = {
  id: 'pet_happy',
  category: 'interaction',
  weight: 0,
  canEnter: () => false,
  onEnter: (pet, _world, api) => {
    pet.bd.dur = 1.6;
    pet.anim = 'swipe';
    api.sayRandom(pet, 'happy', 1.4);
  },
  onTick: (pet, _world, _dt, api) => {
    pet.rot = Math.sin(pet.bt * 10) * 0.12;
    pet.sy = 1 + Math.sin(pet.bt * 12) * 0.06;
    if (pet.bt > pet.bd.dur) {
      pet.rot = 0;
      api.endBehavior(pet);
    }
  },
  onExit: (pet) => {
    pet.rot = 0;
  },
  drawOverlay: (ctx, pet) => {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const p = ((pet.bt * 0.9 + i * 0.33) % 1 + 1) % 1;
      const x = pet.x + (i - 1) * pet.w * 0.32;
      const y = pet.y - pet.h - 8 - p * 26;
      ctx.globalAlpha = 1 - p;
      ctx.fillStyle = '#FF6B8B';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('♥', x, y);
    }
    ctx.restore();
  },
};

const poke_react: BehaviorPlugin = {
  id: 'poke_react',
  category: 'interaction',
  weight: 0,
  canEnter: () => false,
  onEnter: (pet, _world, api) => {
    pet.bd.dur = 0.85;
    pet.anim = 'swipe';
    api.sayRandom(pet, 'angry', 1.1);
  },
  onTick: (pet, _world, _dt, api) => {
    pet.x += Math.sin(pet.bt * 46) * 1.6;
    pet.sx = 1.12;
    pet.sy = 0.9;
    if (pet.bt > pet.bd.dur) api.endBehavior(pet);
  },
  drawOverlay: (ctx, pet) => {
    ctx.save();
    ctx.strokeStyle = '#1E1E24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pet.x + pet.w * 0.36, pet.y - pet.h - 6);
    ctx.lineTo(pet.x + pet.w * 0.36, pet.y - pet.h - 18);
    ctx.stroke();
    ctx.restore();
  },
};

const grab_dizzy: BehaviorPlugin = {
  id: 'grab_dizzy',
  category: 'interaction',
  weight: 0,
  canEnter: () => false,
  onEnter: (pet) => {
    pet.bd.dur = 1.4;
    pet.anim = 'idle';
  },
  onTick: (pet, _world, _dt, api) => {
    const k = 1 - pet.bt / pet.bd.dur;
    pet.rot = Math.sin(pet.bt * 9) * 0.22 * Math.max(0, k);
    if (pet.bt > pet.bd.dur) {
      pet.rot = 0;
      api.endBehavior(pet);
    }
  },
  onExit: (pet) => {
    pet.rot = 0;
  },
  drawOverlay: (ctx, pet) => {
    ctx.save();
    const cx = pet.x;
    const cy = pet.y - pet.h - 12;
    for (let i = 0; i < 3; i++) {
      const a = pet.bt * 7 + (i * Math.PI * 2) / 3;
      ctx.fillStyle = '#FFD43B';
      ctx.strokeStyle = '#1E1E24';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 14, cy + Math.sin(a) * 5, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  },
};

const pet_collide: BehaviorPlugin = {
  id: 'pet_collide',
  category: 'interaction',
  weight: 0,
  canEnter: () => false,
  onEnter: (pet, _world, api) => {
    pet.bd.dur = 0.45;
    pet.anim = 'swipe';
    api.say(pet, '!?', 'alert', 0.7);
  },
  onTick: (pet, _world, _dt, api) => {
    if (pet.bt > pet.bd.dur) api.endBehavior(pet);
  },
  drawOverlay: (ctx, pet) => {
    ctx.save();
    ctx.strokeStyle = '#FF6B4A';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const r0 = pet.w * 0.4;
      const r1 = r0 + 8 * Math.min(1, pet.bt / 0.3);
      ctx.beginPath();
      ctx.moveTo(pet.x + Math.cos(a) * r0, pet.y - pet.h * 0.5 + Math.sin(a) * r0);
      ctx.lineTo(pet.x + Math.cos(a) * r1, pet.y - pet.h * 0.5 + Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();
  },
};

const pet_stack: BehaviorPlugin = {
  id: 'pet_stack',
  category: 'interaction',
  weight: 0,
  canEnter: () => false,
  onEnter: (pet) => {
    pet.anim = 'idle';
  },
  onTick: (pet, _world, _dt, api) => {
    const below = pet.stackOn;
    if (!below || !below.grounded || below.hidden || pet.bt > 14) {
      pet.stackOn = null;
      api.endBehavior(pet);
      return;
    }
    pet.x = below.x;
    pet.y = below.y - below.h * 0.92;
    pet.grounded = true;
    pet.platformId = below.platformId;
    pet.anim = 'idle';
    below.sy = Math.min(below.sy, 0.9);
    below.sx = Math.max(below.sx, 1.08);
  },
  onExit: (pet) => {
    pet.stackOn = null;
  },
};

export const INTERACTION_BEHAVIORS: BehaviorPlugin[] = [pet_happy, poke_react, grab_dizzy, pet_collide, pet_stack];
