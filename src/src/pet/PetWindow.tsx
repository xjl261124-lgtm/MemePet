import { useEffect, useRef } from 'react';
import { busOn } from '../core/bus';
import { loadState } from '../core/state';
import { call, on } from '../core/tauri';
import { PetEngine } from './engine';
import { PetRenderer } from './renderer';
import { loadAllSprites, type LoadedSprite } from './sprites';
import { listLibrary } from '../importer/library';
import type { Platform } from '../core/types';

interface GeometrySnapshot {
  windows: { x: number; y: number; w: number }[];
  taskbar_top: number;
  screen_w: number;
  screen_h: number;
  fullscreen: boolean;
}

export default function PetWindow() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let disposed = false;
    let raf = 0;
    let engine: PetEngine | null = null;
    let renderer: PetRenderer | null = null;
    let sprites: Map<string, LoadedSprite> | null = null;
    let hiddenByBoss = false;
    let hiddenByFullscreen = false;
    let lastGeometry: GeometrySnapshot | null = null;
    let lastHitSent = 0;
    let lastHitJson = '';
    const dpr = () => window.devicePixelRatio || 1;

    const pointer = {
      down: false,
      petId: null as string | null,
      lastX: 0,
      lastY: 0,
      lastT: 0,
      downX: 0,
      downY: 0,
      downT: 0,
      moved: 0,
      x: -1,
      y: -1,
    };

    function applyGeometry(g: GeometrySnapshot) {
      lastGeometry = g;
      if (!engine) return;
      const d = dpr();
      const width = g.screen_w / d;
      const height = g.screen_h / d;
      const platforms: Platform[] = [];
      const taskbarY = g.taskbar_top / d;
      if (taskbarY < height - 6) {
        platforms.push({ id: 'taskbar', x1: 0, x2: width, y: taskbarY, kind: 'taskbar' });
      }
      g.windows.forEach((w, i) => {
        platforms.push({
          id: `win-${Math.round(w.x)}-${Math.round(w.y)}-${Math.round(w.w)}-${i}`,
          x1: w.x / d,
          x2: (w.x + w.w) / d,
          y: w.y / d,
          kind: 'window',
        });
      });
      platforms.push({ id: 'floor', x1: 0, x2: width, y: height, kind: 'floor' });
      engine.setGeometry(width, height, platforms);
      hiddenByFullscreen = g.fullscreen;
    }

    function applyState() {
      if (!engine) return;
      const s = loadState();
      engine.setScale(s.settings.scale);
      engine.syncPets(s.pets, s.settings.scale);
      hiddenByFullscreen = hiddenByFullscreen && s.settings.fullscreenHide;
    }

    async function boot() {
      const lib = listLibrary();
      sprites = await loadAllSprites(lib);
      if (disposed || !canvasRef.current) return;
      const getSize = (spriteId: string) => {
        const sp = sprites?.get(spriteId) ?? sprites?.get('ferris');
        return { w: sp?.normW ?? 76, h: sp?.normH ?? 76 };
      };
      engine = new PetEngine({ width: window.innerWidth, height: window.innerHeight, spriteSize: getSize });
      renderer = new PetRenderer(canvasRef.current, engine, sprites);
      applyState();
      const geo = await call<GeometrySnapshot>('get_geometry');
      if (geo) applyGeometry(geo);

      on<GeometrySnapshot>('world-geometry', (g) => applyGeometry(g));
      on<[number, number]>('cursor-pos', ([x, y]) => {
        if (!engine) return;
        const d = dpr();
        engine.world.cursor.x = x / d;
        engine.world.cursor.y = y / d;
      });
      on<boolean>('boss-hidden', (hidden) => {
        hiddenByBoss = hidden;
      });
      on<{ state: string; message?: string | null }>('agent-event', (ev) => {
        if (!engine) return;
        engine.triggerAgent(ev.state as 'thinking' | 'done' | 'error' | 'idle', ev.message ?? undefined);
      });

      busOn((msg) => {
        if (!engine) return;
        if (msg.type === 'state-changed') applyState();
        else if (msg.type === 'toy') engine.triggerToy(msg.id);
        else if (msg.type === 'agent') engine.triggerAgent(msg.state, msg.message);
        else if (msg.type === 'cmd' && msg.name === 'show-all') engine.showAll();
      });

      window.addEventListener('resize', () => {
        renderer?.resize();
        if (lastGeometry) applyGeometry(lastGeometry);
      });

      let last = performance.now();
      const loop = (now: number) => {
        if (disposed || !engine || !renderer) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const suppressed = hiddenByBoss || hiddenByFullscreen;
        if (suppressed) {
          renderer.render();
          if (now - lastHitSent > 200) {
            lastHitSent = now;
            lastHitJson = '[]';
            call('update_hit_rects', { rects: [] });
          }
        } else {
          // hover detection from last pointer position
          if (!pointer.down && pointer.x >= 0) {
            const p = engine.petAt(pointer.x, pointer.y);
            if (p) engine.hover(p.id);
          }
          engine.update(dt);
          renderer.render();
          if (now - lastHitSent > 60) {
            lastHitSent = now;
            const rects = engine.hitRects();
            const json = JSON.stringify(rects);
            if (json !== lastHitJson) {
              lastHitJson = json;
              call('update_hit_rects', { rects });
            }
          }
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }

    boot();

    const canvas = canvasRef.current;
    const onPointerDown = (e: PointerEvent) => {
      if (!engine) return;
      const x = e.clientX;
      const y = e.clientY;
      pointer.x = x;
      pointer.y = y;
      const pet = engine.petAt(x, y);
      if (!pet) return;
      pointer.down = true;
      pointer.petId = pet.id;
      pointer.lastX = x;
      pointer.lastY = y;
      pointer.lastT = performance.now();
      pointer.downX = x;
      pointer.downY = y;
      pointer.downT = pointer.lastT;
      pointer.moved = 0;
      canvas?.setPointerCapture(e.pointerId);
      engine.grab(pet.id, x, y);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!engine) return;
      const x = e.clientX;
      const y = e.clientY;
      pointer.x = x;
      pointer.y = y;
      if (!pointer.down || !pointer.petId) return;
      const now = performance.now();
      const dt = Math.max(0.004, (now - pointer.lastT) / 1000);
      const vx = (x - pointer.lastX) / dt;
      const vy = (y - pointer.lastY) / dt;
      pointer.moved += Math.abs(x - pointer.lastX) + Math.abs(y - pointer.lastY);
      pointer.lastX = x;
      pointer.lastY = y;
      pointer.lastT = now;
      engine.dragTo(pointer.petId, x, y, vx, vy);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!engine || !pointer.down || !pointer.petId) return;
      pointer.down = false;
      const now = performance.now();
      const isClick = pointer.moved < 5 && now - pointer.downT < 320;
      const id = pointer.petId;
      pointer.petId = null;
      try {
        canvas?.releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      engine.release(id);
      if (isClick) engine.poke(id);
    };

    canvas?.addEventListener('pointerdown', onPointerDown);
    canvas?.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      canvas?.removeEventListener('pointerdown', onPointerDown);
      canvas?.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  return <canvas ref={canvasRef} className="pet-canvas" />;
}
