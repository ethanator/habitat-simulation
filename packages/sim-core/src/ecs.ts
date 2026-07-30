import type {
  AIState,
  Age,
  Carnivore,
  Energy,
  GeneticModifiers,
  Health,
  Herbivore,
  PlantGrowth,
  PlayerInput,
  Perception,
  Reproduction,
  Species,
  Transform,
} from "./components";

/** Plain incrementing counter, unlike hecs' generational indices — the JS side only ever
 * treats this as an opaque unique key (see `entityBits` in the export frame), so no
 * generation/recycling scheme is needed. */
export type EntityId = bigint;

/**
 * Component storage as one `Map<EntityId, T>` per component type — the TS equivalent of hecs'
 * archetype storage, sized for this sim's entity counts (low hundreds), where a plain Map per
 * column is simpler than replicating archetype/query-caching machinery for no real benefit.
 * Systems query by iterating the smallest natural "this entity is alive" set (`speciesTags`)
 * and checking membership on the other maps, mirroring the Rust systems' `world.query::<...>()`
 * tuples closely enough to keep the two implementations easy to compare side by side.
 */
export class Ecs {
  private nextId: EntityId = 1n;

  transforms = new Map<EntityId, Transform>();
  healths = new Map<EntityId, Health>();
  ages = new Map<EntityId, Age>();
  energies = new Map<EntityId, Energy>();
  speciesTags = new Map<EntityId, Species>();
  reproductions = new Map<EntityId, Reproduction>();
  aiStates = new Map<EntityId, AIState>();
  herbivores = new Map<EntityId, Herbivore>();
  carnivores = new Map<EntityId, Carnivore>();
  perceptions = new Map<EntityId, Perception>();
  plantGrowths = new Map<EntityId, PlantGrowth>();
  geneticModifiers = new Map<EntityId, GeneticModifiers>();
  playerInputs = new Map<EntityId, PlayerInput>();
  playerControlled = new Set<EntityId>();

  allocate(): EntityId {
    const id = this.nextId;
    this.nextId += 1n;
    return id;
  }

  despawn(id: EntityId): void {
    this.transforms.delete(id);
    this.healths.delete(id);
    this.ages.delete(id);
    this.energies.delete(id);
    this.speciesTags.delete(id);
    this.reproductions.delete(id);
    this.aiStates.delete(id);
    this.herbivores.delete(id);
    this.carnivores.delete(id);
    this.perceptions.delete(id);
    this.plantGrowths.delete(id);
    this.geneticModifiers.delete(id);
    this.playerInputs.delete(id);
    this.playerControlled.delete(id);
  }

  /** Every live entity (animal or plant) has a species tag — the one component that is never
   * removed independently of the entity itself, making it the reliable "is alive" check. */
  contains(id: EntityId): boolean {
    return this.speciesTags.has(id);
  }
}
