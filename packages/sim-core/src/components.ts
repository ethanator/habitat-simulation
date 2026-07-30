import type { Vec3 } from "./vec3";
import type { EntityId } from "./ecs";

// Mirrors `sim::components::Species::as_u8()` in crates/sim/src/components.rs.
export enum Species {
  Grass = 0,
  Alpaca = 1,
  Deer = 2,
  Wolf = 3,
  Fox = 4,
}

export enum Diet {
  Producer,
  Herbivore,
  Carnivore,
}

export interface Transform {
  position: Vec3;
  heading: number;
}

export interface Health {
  current: number;
  max: number;
}

export enum LifeStage {
  Juvenile,
  Adult,
  Elder,
}

export interface Age {
  seconds: number;
  stage: LifeStage;
}

export interface Energy {
  current: number;
  max: number;
}

export enum ReproState {
  Ineligible,
  Eligible,
  Gestating,
  Cooldown,
}

export interface Reproduction {
  state: ReproState;
  cooldownRemaining: number;
  gestationRemaining: number;
  /** Set while gestating so offspring can be attributed to both parents later (genetics hook). */
  mate: EntityId | null;
}

export function defaultReproduction(): Reproduction {
  return { state: ReproState.Ineligible, cooldownRemaining: 0, gestationRemaining: 0, mate: null };
}

export enum AIStateKind {
  Idle,
  Wander,
  Forage,
  Hunt,
  Flee,
  Eat,
  Dead,
}

export interface AIState {
  state: AIStateKind;
  timer: number;
  /** Random wander target, re-picked periodically by the movement system. */
  wanderTarget: Vec3;
}

export function defaultAIState(): AIState {
  return { state: AIStateKind.Wander, timer: 0, wanderTarget: { x: 0, y: 0, z: 0 } };
}

export interface Herbivore {
  forageTarget: EntityId | null;
}

export interface Carnivore {
  huntTarget: EntityId | null;
  chaseTimer: number;
  /** Gates catch-roll frequency to ~once/second — without it, sitting in catch range for
   * several ticks in a row would re-roll `hunt_success_chance` every tick (10Hz). */
  catchAttemptCooldown: number;
}

export interface Perception {
  visionRange: number;
}

export interface PlantGrowth {
  growthStage: number;
  growthRatePerSecond: number;
  /** Baked in at spawn time from this patch's biome — avoids a per-tick position lookup. */
  growthMultiplier: number;
  biomassValue: number;
}

/** Reserved for a future genetics pass. All multipliers stay at 1.0 today. */
export interface GeneticModifiers {
  speedModifier: number;
  visionModifier: number;
  energyEfficiencyModifier: number;
}

export function defaultGeneticModifiers(): GeneticModifiers {
  return { speedModifier: 1, visionModifier: 1, energyEfficiencyModifier: 1 };
}

export interface PlayerInput {
  moveDir: Vec3;
  actionRequested: boolean;
}
