import type { BehaviorPlugin } from './types';

const agent_thinking: BehaviorPlugin = {
  id: 'agent_thinking',
  category: 'reaction',
  weight: 0,
  canEnter: () => false,
  onEnter: (pet) => {
    pet.bd.dur = 8;
    pet.anim = 'idle';
  },
  onTick: (pet, _world, _dt, api) => {
    pet.rot = Math.sin(pet.bt * 5) * 0.06;
    if (pet.bt > pet.bd.dur) {
      pet.rot = 0;
      api.endBehavior(pet);
    }
  },
  onExit: (pet) => {
    pet.rot = 0;
  },
  drawOverlay: (ctx, pet) => {
    const cx = pet.x;
    const cy = pet.y - pet.h - 14;
    ctx.save();
    ctx.strokeStyle = '#1E1E24';
    ctx.lineWidth = 2;
    ctx.fillStyle = '#FFFDF5';
    ctx.beginPath();
    ctx.roundRect(cx - 18, cy - 12, 36, 18, 8);
    ctx.fill();
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const on = Math.floor(pet.bt * 3) % 3 === i;
      ctx.fillStyle = on ? '#FF6B4A' : '#1E1E24';
      ctx.beginPath();
      ctx.arc(cx - 10 + i * 10, cy - 3, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },
};

const agent_done: BehaviorPlugin = {
  id: 'agent_done',
  category: 'reaction',
  weight: 0,
  canEnter: () => false,
  onEnter: (pet) => {
    pet.bd.dur = 3.2;
    pet.anim = 'swipe';
  },
  onTick: (pet, _world, _dt, api) => {
    pet.sy = 1 + Math.abs(Math.sin(pet.bt * 9)) * 0.12;
    pet.rot = Math.sin(pet.bt * 9) * 0.08;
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
    const colors = ['#FFD43B', '#38D9A9', '#FF6B4A', '#748FFC'];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = 12 + ((pet.bt * 46 + i * 13) % 34);
      ctx.globalAlpha = Math.max(0, 1 - r / 50);
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.arc(pet.x + Math.cos(a) * r, pet.y - pet.h * 0.6 + Math.sin(a) * r, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },
};

const agent_error: BehaviorPlugin = {
  id: 'agent_error',
  category: 'reaction',
  weight: 0,
  canEnter: () => false,
  onEnter: (pet) => {
    pet.bd.dur = 3.4;
    pet.anim = 'swipe';
  },
  onTick: (pet, _world, _dt, api) => {
    pet.rot = Math.sin(pet.bt * 30) * 0.07;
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
      const p = ((pet.bt * 0.6 + i * 0.33) % 1 + 1) % 1;
      ctx.globalAlpha = 0.55 * (1 - p);
      ctx.fillStyle = '#9AA0A6';
      ctx.beginPath();
      ctx.arc(pet.x + (i - 1) * 8, pet.y - pet.h - 6 - p * 20, 5 + p * 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },
};

export const REACTION_BEHAVIORS: BehaviorPlugin[] = [agent_thinking, agent_done, agent_error];
