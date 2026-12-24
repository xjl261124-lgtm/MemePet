import type { Lang } from './i18n';

export type Personality = 'troublemaker' | 'lazy' | 'clingy';
export type AnimName = 'idle' | 'walk' | 'run' | 'swipe' | 'lie' | 'fall' | 'drag';
export type AgentState = 'idle' | 'thinking' | 'done' | 'error';
export type ThemeMode = 'auto' | 'light' | 'dark';

export interface PetConfig {
  id: string;
  name: string;
  spriteId: string;
  personality: Personality;
  lines: string[];
  visible: boolean;
  lockedAerial: string | null;
}

export interface Settings {
  lang: Lang;
  theme: ThemeMode;
  scale: number;
  tolerance: number;
  autoRemoveBg: boolean;
  bossHidden: boolean;
  fullscreenHide: boolean;
  typingAvoid: boolean;
}

export interface AppState {
  settings: Settings;
  pets: PetConfig[];
}

export interface SpriteDef {
  id: string;
  name: string;
  builtin: boolean;
  frames: Partial<Record<AnimName, string>>;
  pixelated: boolean;
  naturalW: number;
  naturalH: number;
  credit?: string;
}

export interface LibraryItem {
  id: string;
  name: string;
  dataUrl: string;
  naturalW: number;
  naturalH: number;
  isGif: boolean;
  frames?: number;
}

export interface Platform {
  id: string;
  x1: number;
  x2: number;
  y: number;
  kind: 'taskbar' | 'window' | 'floor';
}

export interface CursorPos {
  x: number;
  y: number;
}

export interface BallState {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export interface World {
  width: number;
  height: number;
  time: number;
  platforms: Platform[];
  cursor: CursorPos;
  laserOn: boolean;
  ballOn: boolean;
  ball: BallState;
  gravity: number;
  dpr: number;
  shake: number;
}

export interface Bubble {
  text: string;
  until: number;
  tone: 'normal' | 'happy' | 'angry' | 'alert' | 'agent';
}

export interface PetState {
  id: string;
  name: string;
  spriteId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: 1 | -1;
  grounded: boolean;
  platformId: string | null;
  stackOn: PetState | null;
  behaviorId: string;
  bt: number;
  bd: Record<string, number>;
  personality: Personality;
  lines: string[];
  bubble: Bubble | null;
  anim: AnimName;
  animT: number;
  sx: number;
  sy: number;
  rot: number;
  scale: number;
  hidden: boolean;
  dragging: boolean;
  hoverT: number;
  pokeT: number;
  dragShake: number;
  lockedAerial: string | null;
  agentState: AgentState;
  zzzT: number;
  hopTarget: string | null;
  colorSeed: number;
  dizzyPending: boolean;
  collideCd: number;
}

export interface HitRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
