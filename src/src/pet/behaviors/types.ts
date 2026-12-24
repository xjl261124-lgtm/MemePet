import type { AnimName, Bubble, PetState, World } from '../../core/types';

export type BehaviorCategory = 'aerial' | 'ground' | 'interaction' | 'reaction' | 'personality';

export interface EngineApi {
  rng(): number;
  say(pet: PetState, text: string, tone?: Bubble['tone'], dur?: number): void;
  sayRandom(pet: PetState, tone?: Bubble['tone'], dur?: number): void;
  endBehavior(pet: PetState): void;
  startBehavior(pet: PetState, id: string, force?: boolean): boolean;
  launchAerial(pet: PetState, id?: string): void;
}

export interface BehaviorPlugin {
  id: string;
  category: BehaviorCategory;
  weight: number | ((pet: PetState, world: World) => number);
  /** true => behavior integrates its own movement and skips engine gravity/collision. */
  ownsPhysics?: boolean;
  canEnter(pet: PetState, world: World): boolean;
  onEnter(pet: PetState, world: World, api: EngineApi): void;
  onTick(pet: PetState, world: World, dt: number, api: EngineApi): void;
  onExit?(pet: PetState, world: World): void;
  drawOverlay?(ctx: CanvasRenderingContext2D, pet: PetState, time: number): void;
  anim?: AnimName | ((pet: PetState) => AnimName);
}
