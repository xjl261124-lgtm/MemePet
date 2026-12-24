import type { PetState } from '../core/types';
import { getBehavior } from './behaviors';
import type { PetEngine } from './engine';
import type { LoadedSprite } from './sprites';

const BUBBLE_TONES: Record<string, { bg: string; ink: string }> = {
  normal: { bg: '#FFFDF5', ink: '#1E1E24' },
  happy: { bg: '#FFF3BF', ink: '#1E1E24' },
  angry: { bg: '#FFE3E3', ink: '#C92A2A' },
  alert: { bg: '#FFE8D6', ink: '#D9480F' },
  agent: { bg: '#E7F5FF', ink: '#1864AB' },
};

export class PetRenderer {
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  width = 0;
  height = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private engine: PetEngine,
    private sprites: Map<string, LoadedSprite>,
  ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas 2d unavailable');
    this.ctx = ctx;
    this.resize();
  }

  resize(): void {
    this.dpr = window.devicePixelRatio || 1;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.engine.world.dpr = this.dpr;
  }

  render(): void {
    const ctx = this.ctx;
    const world = this.engine.world;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    if (world.shake > 0.01) {
      const s = world.shake * 7;
      ctx.translate(Math.sin(world.time * 70) * s, Math.cos(world.time * 63) * s * 0.6);
    }

    // ball
    if (world.ballOn && world.ball.active) {
      const b = world.ball;
      ctx.save();
      ctx.fillStyle = '#FF6B4A';
      ctx.strokeStyle = '#1E1E24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.35, b.r * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const pet of this.engine.pets) {
      if (pet.hidden) continue;
      this.drawPet(pet);
    }

    // laser dot
    if (world.laserOn) {
      const c = world.cursor;
      ctx.save();
      ctx.fillStyle = 'rgba(255,59,59,0.25)';
      ctx.beginPath();
      ctx.arc(c.x, c.y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FF3B3B';
      ctx.beginPath();
      ctx.arc(c.x, c.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawPet(pet: PetState): void {
    const ctx = this.ctx;
    const sprite = this.sprites.get(pet.spriteId) ?? this.sprites.get('ferris');
    if (!sprite) return;
    const img = sprite.images[pet.anim] ?? sprite.images.idle ?? sprite.images.walk ?? Object.values(sprite.images)[0];
    if (!img) return;

    const w = pet.w * pet.scale;
    const h = pet.h * pet.scale;
    const cy = pet.y - h / 2;

    ctx.save();
    ctx.translate(pet.x, cy);
    ctx.rotate(pet.rot);
    ctx.scale(pet.sx * pet.facing * pet.scale, pet.sy * pet.scale);
    ctx.imageSmoothingEnabled = !sprite.pixelated;
    if (sprite.pixelated) ctx.imageSmoothingQuality = 'low';
    ctx.drawImage(img, -pet.w / 2, -pet.h / 2, pet.w, pet.h);
    ctx.restore();

    // behavior overlay (parachute, balloon, stars...)
    const b = getBehavior(pet.behaviorId);
    if (b.drawOverlay) {
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      b.drawOverlay(ctx, pet, this.engine.world.time);
      ctx.restore();
    }

    if (pet.bubble) this.drawBubble(pet, w, h);
    void cy;
  }

  private drawBubble(pet: PetState, w: number, h: number): void {
    const bubble = pet.bubble;
    if (!bubble) return;
    const ctx = this.ctx;
    const tone = BUBBLE_TONES[bubble.tone] ?? BUBBLE_TONES.normal;
    ctx.save();
    ctx.font = '600 12px "Segoe UI", "Microsoft YaHei", sans-serif';
    const tw = ctx.measureText(bubble.text).width;
    const bw = Math.max(34, tw + 18);
    const bh = 24;
    const bx = Math.max(4, Math.min(this.width - bw - 4, pet.x - bw / 2));
    const by = Math.max(4, pet.y - h - bh - 10);
    ctx.fillStyle = tone.bg;
    ctx.strokeStyle = '#1E1E24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 9);
    ctx.fill();
    ctx.stroke();
    // tail
    ctx.beginPath();
    ctx.moveTo(pet.x - 5, by + bh - 1);
    ctx.lineTo(pet.x, by + bh + 6);
    ctx.lineTo(pet.x + 5, by + bh - 1);
    ctx.closePath();
    ctx.fillStyle = tone.bg;
    ctx.fill();
    ctx.strokeStyle = '#1E1E24';
    ctx.beginPath();
    ctx.moveTo(pet.x - 5, by + bh);
    ctx.lineTo(pet.x, by + bh + 6);
    ctx.lineTo(pet.x + 5, by + bh);
    ctx.stroke();
    ctx.fillStyle = tone.ink;
    ctx.textBaseline = 'middle';
    ctx.fillText(bubble.text, bx + 9, by + bh / 2 + 0.5);
    ctx.restore();
    void w;
  }
}
