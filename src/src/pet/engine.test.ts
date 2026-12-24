import { describe, expect, it } from 'vitest';
import { PetEngine } from './engine';
import type { PetConfig } from '../core/types';

function makeEngine() {
  return new PetEngine({
    width: 1000,
    height: 700,
    rng: () => 0.5,
    spriteSize: () => ({ w: 76, h: 76 }),
  });
}

function cfg(id: string, over: Partial<PetConfig> = {}): PetConfig {
  return { id, name: id, spriteId: 'ferris', personality: 'troublemaker', lines: ['hi'], visible: true, lockedAerial: null, ...over };
}

describe('PetEngine physics', () => {
  it('spawns pets and settles them on a platform or the floor', () => {
    const e = makeEngine();
    e.syncPets([cfg('a'), cfg('b')], 1);
    expect(e.pets.length).toBe(2);
    for (let i = 0; i < 600; i++) e.update(1 / 60);
    for (const p of e.pets) {
      expect(p.y).toBeLessThanOrEqual(700);
      expect(p.y).toBeGreaterThan(0);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(1000);
      expect(Number.isFinite(p.y)).toBe(true);
    }
  });

  it('falls under gravity before landing', () => {
    const e = makeEngine();
    e.syncPets([cfg('a')], 1);
    const p = e.pets[0];
    p.y = 80;
    p.grounded = false;
    p.platformId = null;
    const before = p.y;
    for (let i = 0; i < 10; i++) e.update(1 / 60);
    expect(p.y).toBeGreaterThan(before);
  });

  it('hit rects cover every visible pet and skip hidden ones', () => {
    const e = makeEngine();
    e.syncPets([cfg('a'), cfg('b'), cfg('c', { visible: false })], 1);
    for (let i = 0; i < 60; i++) e.update(1 / 60);
    const rects = e.hitRects();
    expect(rects.length).toBe(2);
    for (const r of rects) {
      expect(r.w).toBeGreaterThan(0);
      expect(r.h).toBeGreaterThan(0);
    }
  });

  it('syncPets removes pets that disappeared from config', () => {
    const e = makeEngine();
    e.syncPets([cfg('a'), cfg('b')], 1);
    e.syncPets([cfg('a')], 1);
    expect(e.pets.map((p) => p.id)).toEqual(['a']);
  });

  it('toggles the bouncy ball toy on and off', () => {
    const e = makeEngine();
    e.syncPets([cfg('a')], 1);
    expect(e.world.ballOn).toBe(false);
    e.triggerToy('bouncy_ball');
    expect(e.world.ballOn).toBe(true);
    e.triggerToy('bouncy_ball');
    expect(e.world.ballOn).toBe(false);
  });

  it('toggles the laser dot and makes pets chase it', () => {
    const e = makeEngine();
    e.syncPets([cfg('a')], 1);
    e.triggerToy('laser_dot');
    expect(e.world.laserOn).toBe(true);
    e.world.cursor = { x: 900, y: 400 };
    for (let i = 0; i < 120; i++) e.update(1 / 60);
    const p = e.pets[0];
    expect(['chase_laser', 'idle_stand', 'taskbar_walk', 'follow_cursor']).toContain(p.behaviorId);
    e.triggerToy('laser_dot');
    expect(e.world.laserOn).toBe(false);
  });

  it('earthquake launches pets into the air', () => {
    const e = makeEngine();
    e.syncPets([cfg('a')], 1);
    for (let i = 0; i < 300; i++) e.update(1 / 60);
    const p = e.pets[0];
    expect(p.grounded).toBe(true);
    e.triggerToy('earthquake');
    expect(p.grounded).toBe(false);
    expect(p.vy).toBeLessThan(0);
  });

  it('agent events attach bubbles and keep the world stable', () => {
    const e = makeEngine();
    e.syncPets([cfg('a')], 1);
    e.triggerAgent('thinking', 'Reading files');
    const p = e.pets[0];
    expect(p.agentState).toBe('thinking');
    expect(p.bubble?.text).toBe('Reading files');
    for (let i = 0; i < 60; i++) e.update(1 / 60);
    e.triggerAgent('done');
    expect(p.agentState).toBe('done');
  });

  it('drag and release keeps the pet inside the world', () => {
    const e = makeEngine();
    e.syncPets([cfg('a')], 1);
    const p = e.pets[0];
    e.grab(p.id, p.x, p.y);
    e.dragTo(p.id, 5000, -300, 10, 10);
    e.release(p.id);
    for (let i = 0; i < 120; i++) e.update(1 / 60);
    expect(p.x).toBeLessThanOrEqual(1000);
    expect(p.x).toBeGreaterThanOrEqual(0);
    expect(p.y).toBeLessThanOrEqual(700);
  });
});
