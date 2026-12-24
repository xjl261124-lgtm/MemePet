import type { AgentState, Bubble, HitRect, PetConfig, PetState, Platform, World } from '../core/types';
import { getBehavior, hasBehavior, pickAerial, pickWeighted, type BehaviorPlugin, type EngineApi } from './behaviors';

export interface SpriteSize {
  w: number;
  h: number;
}

export interface EngineOptions {
  width: number;
  height: number;
  gravity?: number;
  rng?: () => number;
  spriteSize: (spriteId: string) => SpriteSize;
}

const AERIAL_IDS = ['parachute', 'balloon', 'propeller', 'super_bounce', 'glass_splat'];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export class PetEngine implements EngineApi {
  world: World;
  pets: PetState[] = [];
  private rngFn: () => number;
  private spriteSize: (spriteId: string) => SpriteSize;
  private hovered = new Set<string>();
  private scale = 1;

  constructor(opts: EngineOptions) {
    this.rngFn = opts.rng ?? Math.random;
    this.spriteSize = opts.spriteSize;
    this.world = {
      width: opts.width,
      height: opts.height,
      time: 0,
      platforms: [
        { id: 'taskbar', x1: 0, x2: opts.width, y: opts.height - 48, kind: 'taskbar' },
        { id: 'floor', x1: 0, x2: opts.width, y: opts.height, kind: 'floor' },
      ],
      cursor: { x: opts.width / 2, y: opts.height / 2 },
      laserOn: false,
      ballOn: false,
      ball: { active: false, x: 0, y: 0, vx: 0, vy: 0, r: 14 },
      gravity: opts.gravity ?? 1800,
      dpr: 1,
      shake: 0,
    };
  }

  // ---------------------------------------------------------------- EngineApi

  rng(): number {
    return this.rngFn();
  }

  say(pet: PetState, text: string, tone: Bubble['tone'] = 'normal', dur = 2.2): void {
    if (!text) return;
    pet.bubble = { text: text.slice(0, 48), until: this.world.time + dur, tone };
  }

  sayRandom(pet: PetState, tone: Bubble['tone'] = 'normal', dur = 2.2): void {
    const lines = pet.lines.map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return;
    this.say(pet, lines[Math.floor(this.rng() * lines.length)], tone, dur);
  }

  endBehavior(pet: PetState): void {
    pet.bd.done = 1;
  }

  startBehavior(pet: PetState, id: string, force = false): boolean {
    if (!hasBehavior(id)) return false;
    const b = getBehavior(id);
    if (!force && !b.canEnter(pet, this.world)) return false;
    if (pet.behaviorId === id && !force) return false;
    const prev = getBehavior(pet.behaviorId);
    if (prev.onExit) prev.onExit(pet, this.world);
    pet.behaviorId = id;
    pet.bt = 0;
    pet.bd = {};
    pet.anim = typeof b.anim === 'function' ? b.anim(pet) : b.anim ?? 'idle';
    pet.animT = 0;
    b.onEnter(pet, this.world, this);
    return true;
  }

  launchAerial(pet: PetState, id?: string): void {
    pet.grounded = false;
    pet.platformId = null;
    pet.stackOn = null;
    const b = id && hasBehavior(id) ? getBehavior(id) : pickAerial(pet, this.world, this.rngFn, pet.vy < 0);
    this.startBehavior(pet, b.id, true);
  }

  // ---------------------------------------------------------------- setup

  setScale(scale: number): void {
    this.scale = scale;
    for (const pet of this.pets) {
      const size = this.spriteSize(pet.spriteId);
      pet.w = Math.max(24, size.w * scale);
      pet.h = Math.max(24, size.h * scale);
    }
  }

  setGeometry(width: number, height: number, platforms: Platform[]): void {
    const w = this.world;
    w.width = width;
    w.height = height;
    const list: Platform[] = [...platforms];
    if (!list.some((p) => p.id === 'floor')) {
      list.push({ id: 'floor', x1: 0, x2: width, y: height, kind: 'floor' });
    }
    w.platforms = list;
    for (const pet of this.pets) {
      if (pet.x > width) pet.x = width - pet.w / 2;
      if (pet.x < pet.w / 2) pet.x = pet.w / 2;
    }
  }

  syncPets(configs: PetConfig[], scale = this.scale): void {
    const seen = new Set<string>();
    for (const cfg of configs) {
      seen.add(cfg.id);
      let pet = this.pets.find((p) => p.id === cfg.id);
      if (!pet) {
        pet = this.createPet(cfg, scale);
        this.pets.push(pet);
      } else {
        pet.name = cfg.name;
        pet.personality = cfg.personality;
        pet.lines = cfg.lines;
        pet.lockedAerial = cfg.lockedAerial;
        const size = this.spriteSize(cfg.spriteId);
        if (pet.spriteId !== cfg.spriteId) {
          pet.spriteId = cfg.spriteId;
          pet.w = Math.max(24, size.w * scale);
          pet.h = Math.max(24, size.h * scale);
        }
        if (!cfg.visible && !pet.hidden && pet.behaviorId !== 'recall') {
          this.startBehavior(pet, 'recall', true);
        } else if (cfg.visible && pet.hidden) {
          this.restorePet(pet);
        }
      }
    }
    this.pets = this.pets.filter((p) => seen.has(p.id));
  }

  private createPet(cfg: PetConfig, scale: number): PetState {
    const size = this.spriteSize(cfg.spriteId);
    const plat = this.world.platforms.find((p) => p.kind === 'taskbar') ?? this.world.platforms[0];
    const x = 80 + this.rng() * Math.max(80, this.world.width - 160);
    const pet: PetState = {
      id: cfg.id,
      name: cfg.name,
      spriteId: cfg.spriteId,
      x,
      y: plat ? plat.y : this.world.height,
      vx: 0,
      vy: 0,
      w: Math.max(24, size.w * scale),
      h: Math.max(24, size.h * scale),
      facing: this.rng() < 0.5 ? -1 : 1,
      grounded: true,
      platformId: plat ? plat.id : 'floor',
      stackOn: null,
      behaviorId: 'idle_stand',
      bt: 0,
      bd: {},
      personality: cfg.personality,
      lines: cfg.lines,
      bubble: null,
      anim: 'idle',
      animT: 0,
      sx: 1,
      sy: 1,
      rot: 0,
      scale: 1,
      hidden: !cfg.visible,
      dragging: false,
      hoverT: 0,
      pokeT: 0,
      dragShake: 0,
      lockedAerial: cfg.lockedAerial,
      agentState: 'idle',
      zzzT: 0,
      hopTarget: null,
      colorSeed: this.rng() * 6.28,
      dizzyPending: false,
      collideCd: 0,
    };
    this.startBehavior(pet, 'idle_stand', true);
    return pet;
  }

  private restorePet(pet: PetState): void {
    const plat = this.world.platforms.find((p) => p.kind === 'taskbar') ?? this.world.platforms[0];
    pet.hidden = false;
    pet.scale = 1;
    pet.rot = 0;
    pet.x = clamp(pet.x || this.world.width / 2, pet.w, this.world.width - pet.w);
    pet.y = plat ? plat.y : this.world.height;
    pet.grounded = true;
    pet.platformId = plat ? plat.id : 'floor';
    pet.vx = 0;
    pet.vy = 0;
    this.startBehavior(pet, 'idle_stand', true);
  }

  showAll(): void {
    for (const pet of this.pets) {
      if (pet.hidden) this.restorePet(pet);
    }
  }

  // ---------------------------------------------------------------- interaction

  petAt(x: number, y: number): PetState | null {
    for (let i = this.pets.length - 1; i >= 0; i--) {
      const p = this.pets[i];
      if (p.hidden) continue;
      const w = p.w * p.scale;
      const h = p.h * p.scale;
      if (x >= p.x - w / 2 && x <= p.x + w / 2 && y >= p.y - h && y <= p.y) return p;
    }
    return null;
  }

  hitRects(): HitRect[] {
    const out: HitRect[] = [];
    for (const p of this.pets) {
      if (p.hidden) continue;
      const w = p.w * p.scale;
      const h = p.h * p.scale;
      out.push({ id: p.id, x: p.x - w / 2 - 4, y: p.y - h - 4, w: w + 8, h: h + 8 });
    }
    return out;
  }

  hover(petId: string): void {
    const pet = this.pets.find((p) => p.id === petId);
    if (!pet || pet.hidden || pet.dragging) return;
    this.hovered.add(petId);
    pet.hoverT += 1 / 60;
    if (pet.hoverT > 1.1 && pet.grounded && pet.behaviorId !== 'pet_happy') {
      pet.hoverT = -1.5;
      this.startBehavior(pet, 'pet_happy', true);
    }
  }

  poke(petId: string): void {
    const pet = this.pets.find((p) => p.id === petId);
    if (!pet || pet.hidden) return;
    if (pet.behaviorId === 'balloon') {
      this.popBalloon(petId);
      return;
    }
    pet.pokeT += 1;
    if (pet.pokeT >= 3) {
      pet.pokeT = 0;
      this.startBehavior(pet, 'poke_react', true);
      this.say(pet, '😤', 'angry', 1.1);
      pet.sx = 1.2;
      pet.sy = 0.86;
      return;
    }
    this.startBehavior(pet, 'poke_react', true);
  }

  popBalloon(petId: string): void {
    const pet = this.pets.find((p) => p.id === petId);
    if (!pet || pet.behaviorId !== 'balloon') return;
    pet.vy = 150;
    pet.rot = 0;
    this.say(pet, 'POP!', 'alert', 0.9);
    this.endBehavior(pet);
  }

  grab(petId: string, x: number, y: number): void {
    const pet = this.pets.find((p) => p.id === petId);
    if (!pet) return;
    pet.dragging = true;
    pet.grounded = false;
    pet.platformId = null;
    pet.stackOn = null;
    pet.vx = 0;
    pet.vy = 0;
    pet.dragShake = 0;
    pet.anim = 'drag';
    pet.x = x;
    pet.y = y;
  }

  dragTo(petId: string, x: number, y: number, vx: number, vy: number): void {
    const pet = this.pets.find((p) => p.id === petId);
    if (!pet) return;
    pet.x = clamp(x, pet.w / 2, this.world.width - pet.w / 2);
    pet.y = clamp(y, pet.h * 0.5, this.world.height + 60);
    pet.vx = vx;
    pet.vy = vy;
    pet.dragShake += Math.abs(vx) + Math.abs(vy);
    pet.rot = clamp(vx * 0.0016, -0.45, 0.45);
    pet.sx = 0.92;
    pet.sy = 1.08;
  }

  release(petId: string): void {
    const pet = this.pets.find((p) => p.id === petId);
    if (!pet) return;
    pet.dragging = false;
    pet.grounded = false;
    pet.platformId = null;
    pet.rot = 0;
    pet.vx = clamp(pet.vx, -1000, 1000);
    pet.vy = clamp(pet.vy, -1000, 600);
    if (pet.dragShake > 2200) pet.dizzyPending = true;
    pet.dragShake = 0;
    this.chooseNext(pet);
  }

  // ---------------------------------------------------------------- toys

  triggerToy(id: string): void {
    const w = this.world;
    if (id === 'bouncy_ball') {
      w.ballOn = !w.ballOn;
      if (w.ballOn) {
        w.ball = { active: true, x: w.width * 0.5, y: 90, vx: (this.rng() < 0.5 ? -1 : 1) * 230, vy: 0, r: 14 };
      } else {
        w.ball.active = false;
      }
      return;
    }
    if (id === 'laser_dot') {
      w.laserOn = !w.laserOn;
      return;
    }
    if (id === 'earthquake') {
      w.shake = 1;
      for (const pet of this.pets) {
        if (pet.hidden || pet.dragging) continue;
        pet.grounded = false;
        pet.platformId = null;
        pet.stackOn = null;
        pet.vy = -(520 + this.rng() * 220);
        pet.vx = (this.rng() - 0.5) * 380;
        pet.sx = 1.2;
        pet.sy = 0.8;
        this.say(pet, '!', 'alert', 1);
        this.launchAerial(pet);
      }
      return;
    }
    if (id === 'recall_all') {
      for (const pet of this.pets) {
        if (pet.hidden || pet.behaviorId === 'recall') continue;
        this.startBehavior(pet, 'recall', true);
      }
    }
  }

  toggleToy(id: string): void {
    this.triggerToy(id);
  }

  // ---------------------------------------------------------------- agents

  triggerAgent(state: AgentState, message?: string): void {
    const w = this.world;
    for (const pet of this.pets) {
      if (pet.hidden) continue;
      pet.agentState = state;
      if (state === 'thinking') {
        this.startBehavior(pet, 'agent_thinking', true);
        if (message) this.say(pet, message, 'agent', 3.2);
        else this.sayRandom(pet, 'agent', 2.6);
      } else if (state === 'done') {
        pet.grounded = false;
        pet.platformId = null;
        pet.stackOn = null;
        pet.x = clamp(pet.x, 70, Math.max(70, w.width - 70));
        pet.y = 70 + this.rng() * 40;
        pet.vy = 40;
        this.launchAerial(pet, this.rng() < 0.7 ? 'parachute' : 'balloon');
        this.say(pet, message || 'Done!', 'agent', 4);
      } else if (state === 'error') {
        this.startBehavior(pet, 'agent_error', true);
        this.say(pet, message || 'Error!', 'alert', 4);
      } else {
        pet.agentState = 'idle';
      }
    }
  }

  // ---------------------------------------------------------------- loop

  update(rawDt: number): void {
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    const w = this.world;
    w.time += dt;
    w.shake = Math.max(0, w.shake - dt * 2.6);

    for (const pet of this.pets) {
      if (pet.hidden || pet.dragging) continue;
      // platform vanished (window closed) -> start falling
      if (pet.grounded && pet.platformId && pet.platformId !== 'floor' && !pet.stackOn) {
        if (!w.platforms.some((p) => p.id === pet.platformId)) {
          pet.grounded = false;
          pet.platformId = null;
          pet.vy = 60;
          this.endBehavior(pet);
        }
      }
      const b = getBehavior(pet.behaviorId);
      pet.bt += dt;
      pet.animT += dt;
      pet.collideCd = Math.max(0, pet.collideCd - dt);
      b.onTick(pet, w, dt, this);
      if (!b.ownsPhysics) this.integrate(pet, dt);
      const k = Math.min(1, dt * 9);
      pet.sx += (1 - pet.sx) * k;
      pet.sy += (1 - pet.sy) * k;
      if (pet.bubble && w.time > pet.bubble.until) pet.bubble = null;
      if (!this.hovered.has(pet.id) && pet.hoverT > 0) pet.hoverT = Math.max(0, pet.hoverT - dt * 2);
      if (pet.pokeT > 0 && pet.behaviorId !== 'poke_react') pet.pokeT = Math.max(0, pet.pokeT - dt);
      if (pet.bd.done) this.chooseNext(pet);
    }
    this.hovered.clear();

    this.separatePets();
    this.updateToys(dt);
  }

  private integrate(pet: PetState, dt: number): void {
    const w = this.world;
    const prevY = pet.y;
    const wasGrounded = pet.grounded;
    pet.vy += w.gravity * dt;
    pet.x += pet.vx * dt;
    pet.y += pet.vy * dt;
    const half = pet.w / 2;
    if (pet.x < half) {
      pet.x = half;
      pet.vx = Math.abs(pet.vx) * 0.4;
    } else if (pet.x > w.width - half) {
      pet.x = w.width - half;
      pet.vx = -Math.abs(pet.vx) * 0.4;
    }
    if (pet.y < pet.h * 0.4) {
      pet.y = pet.h * 0.4;
      pet.vy = Math.abs(pet.vy) * 0.3;
    }

    // stack onto another pet's head (slow fall only)
    if (pet.vy > 0 && pet.vy < 520 && !pet.stackOn) {
      for (const other of this.pets) {
        if (other === pet || other.hidden || !other.grounded || other.stackOn) continue;
        const top = other.y - other.h * 0.92;
        if (Math.abs(pet.x - other.x) < other.w * 0.42 && prevY <= top + 1 && pet.y >= top) {
          pet.stackOn = other;
          pet.grounded = true;
          pet.platformId = other.platformId;
          pet.y = top;
          pet.vy = 0;
          pet.sx = 1.18;
          pet.sy = 0.84;
          this.startBehavior(pet, 'pet_stack', true);
          return;
        }
      }
    }

    if (pet.vy >= 0) {
      let hit: Platform | null = null;
      for (const p of w.platforms) {
        if (pet.x < p.x1 || pet.x > p.x2) continue;
        if (prevY <= p.y + 1 && pet.y >= p.y) {
          if (!hit || p.y < hit.y) hit = p;
        }
      }
      if (hit) {
        const impact = pet.vy;
        pet.y = hit.y;
        pet.vy = 0;
        pet.grounded = true;
        pet.platformId = hit.id;
        pet.vx *= 0.4;
        if (pet.hopTarget === hit.id) pet.hopTarget = null;
        if (!wasGrounded || impact > 200) {
          pet.sx = 1.24;
          pet.sy = 0.76;
        }
        return;
      }
      if (pet.y >= w.height) {
        pet.y = w.height;
        pet.vy = 0;
        pet.grounded = true;
        pet.platformId = 'floor';
        pet.vx = 0;
        pet.hopTarget = null;
        if (!wasGrounded) {
          pet.sx = 1.24;
          pet.sy = 0.76;
        }
      }
    }
  }

  private separatePets(): void {
    const w = this.world;
    for (let i = 0; i < this.pets.length; i++) {
      const a = this.pets[i];
      if (a.hidden || a.dragging || !a.grounded || a.stackOn) continue;
      for (let j = i + 1; j < this.pets.length; j++) {
        const b = this.pets[j];
        if (b.hidden || b.dragging || !b.grounded || b.stackOn) continue;
        if (Math.abs(a.y - b.y) > Math.max(a.h, b.h) * 0.4) continue;
        const minDist = (a.w + b.w) * 0.34;
        const dx = b.x - a.x;
        const dist = Math.abs(dx);
        if (dist >= minDist) continue;
        const dir = dx >= 0 ? 1 : -1;
        const push = (minDist - dist) / 2;
        a.x = clamp(a.x - dir * push, a.w / 2, w.width - a.w / 2);
        b.x = clamp(b.x + dir * push, b.w / 2, w.width - b.w / 2);
        if (a.collideCd <= 0 && b.collideCd <= 0) {
          a.collideCd = 1.6;
          b.collideCd = 1.6;
          a.facing = dir === 1 ? -1 : 1;
          b.facing = dir === 1 ? 1 : -1;
          this.startBehavior(a, 'pet_collide', true);
          this.startBehavior(b, 'pet_collide', true);
        }
      }
    }
  }

  private updateToys(dt: number): void {
    const w = this.world;
    if (w.ballOn) {
      const ball = w.ball;
      ball.active = true;
      ball.vy += 1500 * dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      if (ball.x < ball.r) {
        ball.x = ball.r;
        ball.vx = Math.abs(ball.vx) * 0.8;
      } else if (ball.x > w.width - ball.r) {
        ball.x = w.width - ball.r;
        ball.vx = -Math.abs(ball.vx) * 0.8;
      }
      if (ball.y < ball.r) {
        ball.y = ball.r;
        ball.vy = Math.abs(ball.vy) * 0.8;
      }
      if (ball.vy > 0) {
        for (const p of w.platforms) {
          if (ball.x >= p.x1 && ball.x <= p.x2 && ball.y >= p.y - ball.r && ball.y - ball.vy * dt <= p.y - ball.r + 2) {
            ball.y = p.y - ball.r;
            ball.vy = -Math.abs(ball.vy) * 0.78;
            ball.vx *= 0.94;
            break;
          }
        }
        if (ball.y > w.height - ball.r) {
          ball.y = w.height - ball.r;
          ball.vy = -Math.abs(ball.vy) * 0.78;
          ball.vx *= 0.94;
        }
      }
    } else {
      w.ball.active = false;
    }

    if (w.laserOn) {
      for (const pet of this.pets) {
        if (pet.hidden || pet.grounded || pet.dragging) continue;
        pet.vx += (w.cursor.x - pet.x) * 0.5 * dt;
      }
    }

    for (const pet of this.pets) {
      if (pet.hidden || !pet.grounded || pet.dragging || pet.stackOn) continue;
      const b = getBehavior(pet.behaviorId);
      if (b.category === 'interaction' || b.category === 'reaction') continue;
      if (w.ballOn && w.ball.active && pet.behaviorId !== 'chase_ball') {
        this.startBehavior(pet, 'chase_ball', true);
      } else if (w.laserOn && pet.behaviorId !== 'chase_laser' && pet.behaviorId !== 'chase_ball') {
        this.startBehavior(pet, 'chase_laser', true);
      }
    }
  }

  private chooseNext(pet: PetState): void {
    const w = this.world;
    const prev = getBehavior(pet.behaviorId);
    if (prev.onExit) prev.onExit(pet, w);
    pet.bd = {};
    pet.bt = 0;

    if (!pet.grounded) {
      const aerial = pickAerial(pet, w, this.rngFn, pet.vy < 0);
      this.startBehavior(pet, aerial.id, true);
      return;
    }
    if (pet.agentState === 'done') {
      pet.agentState = 'idle';
      this.startBehavior(pet, 'agent_done', true);
      return;
    }
    if (w.ballOn && w.ball.active && this.startBehavior(pet, 'chase_ball', true)) return;
    if (w.laserOn && this.startBehavior(pet, 'chase_laser', true)) return;
    if (pet.dizzyPending) {
      pet.dizzyPending = false;
      this.startBehavior(pet, 'grab_dizzy', true);
      return;
    }
    const pick: BehaviorPlugin | null = pickWeighted(pet, w, this.rngFn, {
      category: ['ground', 'personality'],
      exclude: ['recall', 'chase_ball', 'chase_laser'],
    });
    this.startBehavior(pet, pick ? pick.id : 'idle_stand', true);
  }

  /** Debug helper used by tests. */
  aerialIds(): string[] {
    return [...AERIAL_IDS];
  }
}
