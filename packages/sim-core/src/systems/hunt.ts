import type { BiomeMap } from "../biome";
import { visionMultiplier } from "../biome";
import { AIStateKind } from "../components";
import type { Ecs, EntityId } from "../ecs";
import type { Rng } from "../rng";
import type { SpatialGrid } from "../spatial";
import { definition, preyOf, type SpeciesDefinition } from "../speciesData";
import { distance } from "../vec3";

const CATCH_ATTEMPT_INTERVAL_SECONDS = 1.0;

export function run(ecs: Ecs, grid: SpatialGrid, biomeMap: BiomeMap, rng: Rng, dt: number): void {
  for (const [entity, carn] of ecs.carnivores) {
    if (ecs.playerControlled.has(entity)) continue;
    const transform = ecs.transforms.get(entity);
    const energy = ecs.energies.get(entity);
    const ai = ecs.aiStates.get(entity);
    const species = ecs.speciesTags.get(entity);
    if (!transform || !energy || !ai || species === undefined) continue;

    const def = definition(species);

    switch (ai.state) {
      case AIStateKind.Hunt: {
        const target = carn.huntTarget;
        if (target === null) {
          resetToWander(ai, carn);
          break;
        }
        const targetAlive = ecs.healths.has(target);
        if (!targetAlive) {
          resetToWander(ai, carn);
          break;
        }
        const targetPos = grid.positionOf(target);
        if (!targetPos) {
          resetToWander(ai, carn);
          break;
        }

        carn.chaseTimer += dt;
        if (carn.chaseTimer > def.maxChaseSeconds) {
          resetToWander(ai, carn);
          break;
        }

        if (distance(transform.position, targetPos) <= def.catchRadius) {
          carn.catchAttemptCooldown -= dt;
          if (carn.catchAttemptCooldown <= 0) {
            carn.catchAttemptCooldown = CATCH_ATTEMPT_INTERVAL_SECONDS;
            if (attemptKill(ecs, rng, entity, target, def)) {
              resetToWander(ai, carn);
            }
            // Failed attempt: keep chasing, next roll after the cooldown above.
          }
        }
        break;
      }
      case AIStateKind.Wander:
      case AIStateKind.Idle: {
        if (carn.huntTarget !== null || energy.current / energy.max >= def.forageTriggerPct) break;
        const preySpecies = preyOf(species);
        if (preySpecies.length === 0) break;
        const visionRange = def.visionRange * visionMultiplier(biomeMap.biomeAt(transform.position));
        const found = grid.nearestWithin(transform.position, visionRange, (candidate) => {
          const candidateSpecies = ecs.speciesTags.get(candidate);
          return candidateSpecies !== undefined && preySpecies.includes(candidateSpecies);
        });
        if (found) {
          carn.huntTarget = found.entity;
          carn.chaseTimer = 0;
          carn.catchAttemptCooldown = 0;
          ai.state = AIStateKind.Hunt;
        }
        break;
      }
      default:
        break;
    }
  }
}

/** Rolls hunt success chance and, if it lands, kills `target` and feeds `hunter`. Shared by the
 * AI hunt state machine above and the player's manual "attack" action in `playerControl.ts`. */
export function attemptKill(
  ecs: Ecs,
  rng: Rng,
  hunter: EntityId,
  target: EntityId,
  def: SpeciesDefinition,
): boolean {
  if (!rng.chance(def.huntSuccessChance)) return false;

  const targetHealth = ecs.healths.get(target);
  if (targetHealth) targetHealth.current = 0;

  const hunterEnergy = ecs.energies.get(hunter);
  if (hunterEnergy) {
    hunterEnergy.current = Math.min(hunterEnergy.current + def.energyGainPerMealPct * def.maxEnergy, def.maxEnergy);
  }
  return true;
}

function resetToWander(
  ai: { state: AIStateKind },
  carn: { huntTarget: EntityId | null; chaseTimer: number; catchAttemptCooldown: number },
): void {
  ai.state = AIStateKind.Wander;
  carn.huntTarget = null;
  carn.chaseTimer = 0;
  carn.catchAttemptCooldown = 0;
}
