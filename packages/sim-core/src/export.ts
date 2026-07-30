import type { Ecs, EntityId } from "./ecs";

export const MAX_EXPORT_ENTITIES = 4096;

/** Per-frame entity data for the render layer. Mirrors the shape the wasm build used to expose
 * via memory pointers — kept identical so `entityRenderer.ts` needs no changes for this port. */
export interface SimFrame {
  aliveCount: number;
  positions: Float32Array; // index as positions[i*3 + {0,1,2}] for i in [0, aliveCount)
  headings: Float32Array;
  species: Uint8Array;
  healthPct: Float32Array;
  entityBits: BigUint64Array;
}

/** Pre-allocated flat buffers refilled once per tick — avoids allocating fresh typed arrays
 * every frame (no wasm memory boundary exists anymore, but the allocation-churn concern is
 * the same). */
export class ExportBuffers {
  positions = new Float32Array(MAX_EXPORT_ENTITIES * 3);
  headings = new Float32Array(MAX_EXPORT_ENTITIES);
  species = new Uint8Array(MAX_EXPORT_ENTITIES);
  healthPct = new Float32Array(MAX_EXPORT_ENTITIES);
  entityBits = new BigUint64Array(MAX_EXPORT_ENTITIES);
  aliveCount = 0;

  sync(ecs: Ecs): void {
    let i = 0;
    for (const [entity, transform] of ecs.transforms) {
      if (i >= MAX_EXPORT_ENTITIES) break;
      const species = ecs.speciesTags.get(entity);
      if (species === undefined) continue;

      this.positions[i * 3] = transform.position.x;
      this.positions[i * 3 + 1] = transform.position.y;
      this.positions[i * 3 + 2] = transform.position.z;
      this.headings[i] = transform.heading;
      this.species[i] = species;
      this.entityBits[i] = entity;
      this.healthPct[i] = healthPctOf(ecs, entity);

      i++;
    }
    this.aliveCount = i;
  }

  toFrame(): SimFrame {
    return {
      aliveCount: this.aliveCount,
      positions: this.positions,
      headings: this.headings,
      species: this.species,
      healthPct: this.healthPct,
      entityBits: this.entityBits,
    };
  }
}

function healthPctOf(ecs: Ecs, entity: EntityId): number {
  const health = ecs.healths.get(entity);
  const energy = ecs.energies.get(entity);
  if (health && energy) {
    return Math.min(health.current / health.max, energy.current / energy.max);
  }
  if (health) {
    return health.current / health.max;
  }
  const growth = ecs.plantGrowths.get(entity);
  if (growth) {
    return growth.growthStage;
  }
  return 1.0;
}
