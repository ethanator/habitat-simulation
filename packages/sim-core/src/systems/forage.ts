import type { BiomeMap } from "../biome";
import { visionMultiplier } from "../biome";
import { AIStateKind } from "../components";
import type { Ecs, EntityId } from "../ecs";
import type { SpatialGrid } from "../spatial";
import { definition } from "../speciesData";
import { distance } from "../vec3";

const MIN_EDIBLE_GROWTH = 0.2;
const BITE_FRACTION = 0.3;

export function run(ecs: Ecs, grid: SpatialGrid, biomeMap: BiomeMap, dt: number): void {
  for (const [entity, herb] of ecs.herbivores) {
    if (ecs.playerControlled.has(entity)) continue;
    const transform = ecs.transforms.get(entity);
    const energy = ecs.energies.get(entity);
    const ai = ecs.aiStates.get(entity);
    const species = ecs.speciesTags.get(entity);
    if (!transform || !energy || !ai || species === undefined) continue;

    const def = definition(species);

    switch (ai.state) {
      case AIStateKind.Eat: {
        ai.timer -= dt;
        if (ai.timer <= 0) {
          if (herb.forageTarget !== null) {
            consumePatch(ecs, herb.forageTarget, entity, def.eatEfficiency);
          }
          ai.state = AIStateKind.Wander;
          herb.forageTarget = null;
        }
        break;
      }
      case AIStateKind.Forage: {
        const target = herb.forageTarget;
        if (target === null) {
          ai.state = AIStateKind.Wander;
          break;
        }
        const stillValid = ecs.plantGrowths.has(target);
        if (!stillValid) {
          herb.forageTarget = null;
          ai.state = AIStateKind.Wander;
          break;
        }
        const targetPos = grid.positionOf(target);
        if (targetPos && distance(transform.position, targetPos) <= def.catchRadius) {
          ai.state = AIStateKind.Eat;
          ai.timer = def.eatDurationSeconds;
        }
        break;
      }
      case AIStateKind.Wander:
      case AIStateKind.Idle: {
        if (herb.forageTarget !== null || energy.current / energy.max >= def.forageTriggerPct) break;
        const visionRange = def.visionRange * visionMultiplier(biomeMap.biomeAt(transform.position));
        const found = grid.nearestWithin(transform.position, visionRange, (candidate) => {
          const growth = ecs.plantGrowths.get(candidate);
          return growth !== undefined && growth.growthStage > MIN_EDIBLE_GROWTH;
        });
        if (found) {
          herb.forageTarget = found.entity;
          ai.state = AIStateKind.Forage;
        }
        break;
      }
      default:
        break;
    }
  }
}

/** Consumes one bite of `patch` and grants the eater energy proportional to it. Shared by the
 * AI foraging state machine above and the player's manual "eat" action in `playerControl.ts`. */
export function consumePatch(ecs: Ecs, patch: EntityId, eater: EntityId, eatEfficiency: number): boolean {
  const growth = ecs.plantGrowths.get(patch);
  if (!growth) return false;
  const bite = Math.min(growth.growthStage, BITE_FRACTION);
  growth.growthStage -= bite;
  if (bite <= 0) return false;

  const energy = ecs.energies.get(eater);
  if (energy) {
    const gain = bite * growth.biomassValue * eatEfficiency;
    energy.current = Math.min(energy.current + gain, energy.max);
  }
  return true;
}
