import type { BiomeZone } from "./biome";
import { BiomeMap } from "./biome";
import { Species } from "./components";
import { Ecs, type EntityId } from "./ecs";
import { ExportBuffers, type SimFrame } from "./export";
import * as playerControl from "./playerControl";
import { Rng } from "./rng";
import { SpatialGrid } from "./spatial";
import { spawnAdult, spawnPlantPatch } from "./spawn";
import * as death from "./systems/death";
import * as forage from "./systems/forage";
import * as hunger from "./systems/hunger";
import * as hunt from "./systems/hunt";
import * as movement from "./systems/movement";
import * as plantGrowth from "./systems/plantGrowth";
import * as reproduction from "./systems/reproduction";
import { type Vec3 } from "./vec3";

export interface WorldConfig {
  halfExtent: number;
  grassPatches: number;
  alpacas: number;
  deer: number;
  wolves: number;
  foxes: number;
  seed: number;
}

export const DEFAULT_WORLD_CONFIG: WorldConfig = {
  halfExtent: 50.0,
  grassPatches: 500,
  alpacas: 30,
  deer: 10,
  wolves: 3,
  foxes: 1,
  seed: 1,
};

function randomPosition(rng: Rng, halfExtent: number): Vec3 {
  return { x: rng.rangeF32(-halfExtent, halfExtent), y: 0, z: rng.rangeF32(-halfExtent, halfExtent) };
}

export class World {
  readonly ecs: Ecs;
  readonly biomeMap: BiomeMap;
  readonly halfExtent: number;
  timeScale = 1.0;
  paused = false;

  private grid: SpatialGrid;
  private rng: Rng;
  private exportBuffers: ExportBuffers;
  private possessed: EntityId | null = null;
  private possessionEnded = false;

  constructor(config: WorldConfig = DEFAULT_WORLD_CONFIG) {
    this.ecs = new Ecs();
    this.rng = new Rng(BigInt(config.seed));
    this.biomeMap = BiomeMap.generate(this.rng, config.halfExtent);
    this.halfExtent = config.halfExtent;

    for (let i = 0; i < config.grassPatches; i++) {
      spawnPlantPatch(this.ecs, randomPosition(this.rng, config.halfExtent), this.rng, this.biomeMap);
    }
    for (let i = 0; i < config.alpacas; i++) {
      spawnAdult(this.ecs, Species.Alpaca, randomPosition(this.rng, config.halfExtent), this.rng);
    }
    for (let i = 0; i < config.deer; i++) {
      spawnAdult(this.ecs, Species.Deer, randomPosition(this.rng, config.halfExtent), this.rng);
    }
    for (let i = 0; i < config.wolves; i++) {
      spawnAdult(this.ecs, Species.Wolf, randomPosition(this.rng, config.halfExtent), this.rng);
    }
    for (let i = 0; i < config.foxes; i++) {
      spawnAdult(this.ecs, Species.Fox, randomPosition(this.rng, config.halfExtent), this.rng);
    }

    this.grid = new SpatialGrid(5.0);
    this.exportBuffers = new ExportBuffers();
    this.rebuildGrid();
    this.exportBuffers.sync(this.ecs);
  }

  private rebuildGrid(): void {
    this.grid.clear();
    for (const [entity, transform] of this.ecs.transforms) {
      this.grid.insert(entity, transform.position);
    }
  }

  /** Advances the simulation by `realDt` seconds, scaled by `timeScale`. A single step is
   * clamped so a slow frame (or a high time-scale) can't fling entities through the bounds or
   * skip several seconds of hunger drain in one jump. */
  tick(realDt: number): void {
    this.possessionEnded = false;
    if (this.paused) {
      this.exportBuffers.sync(this.ecs);
      return;
    }
    const dt = Math.min(realDt * this.timeScale, 0.25);

    this.rebuildGrid();

    plantGrowth.run(this.ecs, dt);
    forage.run(this.ecs, this.grid, this.biomeMap, dt);
    hunt.run(this.ecs, this.grid, this.biomeMap, this.rng, dt);
    movement.run(this.ecs, this.grid, this.biomeMap, this.rng, dt, this.halfExtent);
    if (this.possessed !== null) {
      playerControl.processAction(this.ecs, this.grid, this.rng, this.possessed);
    }
    hunger.run(this.ecs, dt);
    reproduction.run(this.ecs, this.rng, dt);
    const dead = death.run(this.ecs, this.rng, dt);

    if (this.possessed !== null && dead.includes(this.possessed)) {
      this.possessed = null;
      this.possessionEnded = true;
    }

    this.exportBuffers.sync(this.ecs);
  }

  possess(entity: EntityId): boolean {
    if (!playerControl.isPossessable(this.ecs, entity)) return false;
    if (this.possessed !== null) {
      playerControl.release(this.ecs, this.possessed);
    }
    if (playerControl.possess(this.ecs, entity)) {
      this.possessed = entity;
      return true;
    }
    return false;
  }

  releasePossession(): void {
    if (this.possessed !== null) {
      playerControl.release(this.ecs, this.possessed);
      this.possessed = null;
    }
  }

  setPlayerInput(entity: EntityId, moveDir: Vec3, actionRequested: boolean): void {
    if (this.possessed === entity) {
      playerControl.setInput(this.ecs, entity, moveDir, actionRequested);
    }
  }

  possessedEntity(): EntityId | null {
    return this.possessed;
  }

  possessionJustEnded(): boolean {
    return this.possessionEnded;
  }

  findEntity(bits: EntityId): EntityId | null {
    return this.ecs.contains(bits) ? bits : null;
  }

  spawnSpecies(species: Species, position: Vec3): EntityId {
    return spawnAdult(this.ecs, species, position, this.rng);
  }

  despawn(entity: EntityId): void {
    this.ecs.despawn(entity);
    if (this.possessed === entity) {
      this.possessed = null;
    }
  }

  populationCount(species: Species): number {
    let count = 0;
    for (const tag of this.ecs.speciesTags.values()) {
      if (tag === species) count++;
    }
    return count;
  }

  /** Projects a ground-plane point to the nearest possessable (non-plant) entity within
   * `maxDistance`. Mirrors what the wasm shim's `pick_entity_at` used to do directly against
   * the exported SoA buffers — ported as-is now that `World` is the whole public API. */
  pickEntityAt(x: number, z: number, maxDistance: number): EntityId | null {
    const frame = this.exportBuffers;
    let best: { entity: EntityId; dist: number } | null = null;
    for (let i = 0; i < frame.aliveCount; i++) {
      if (frame.species[i] === Species.Grass) continue;
      const dx = frame.positions[i * 3] - x;
      const dz = frame.positions[i * 3 + 2] - z;
      const dist = Math.hypot(dx, dz);
      if (dist <= maxDistance && (!best || dist < best.dist)) {
        best = { entity: frame.entityBits[i], dist };
      }
    }
    return best ? best.entity : null;
  }

  entityHealthPct(entity: EntityId): number | null {
    const health = this.ecs.healths.get(entity);
    return health ? health.current / health.max : null;
  }

  entityEnergyPct(entity: EntityId): number | null {
    const energy = this.ecs.energies.get(entity);
    return energy ? energy.current / energy.max : null;
  }

  get biomeZones(): BiomeZone[] {
    return this.biomeMap.zones;
  }

  exportFrame(): SimFrame {
    return this.exportBuffers.toFrame();
  }
}
