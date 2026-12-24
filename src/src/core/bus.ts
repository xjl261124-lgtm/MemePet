export type BusMessage =
  | { type: 'state-changed' }
  | { type: 'toy'; id: string; action: 'trigger' | 'toggle' | 'off' }
  | { type: 'agent'; state: 'thinking' | 'done' | 'error' | 'idle'; message?: string }
  | { type: 'cmd'; name: string; payload?: unknown };

type Handler = (msg: BusMessage) => void;

const handlers = new Set<Handler>();
let channel: BroadcastChannel | null = null;
let started = false;

function ensure(): void {
  if (started) return;
  started = true;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('memepet-bus');
      channel.onmessage = (ev) => {
        const msg = ev.data as BusMessage;
        if (msg && typeof msg === 'object') handlers.forEach((h) => h(msg));
      };
    }
  } catch {
    channel = null;
  }
  try {
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (ev) => {
        if (ev.key === 'memepet.state.v1') handlers.forEach((h) => h({ type: 'state-changed' }));
      });
    }
  } catch {
    /* ignore */
  }
}

export function busPost(msg: BusMessage): void {
  ensure();
  try {
    channel?.postMessage(msg);
  } catch {
    /* ignore */
  }
}

export function busOn(handler: Handler): () => void {
  ensure();
  handlers.add(handler);
  return () => handlers.delete(handler);
}
