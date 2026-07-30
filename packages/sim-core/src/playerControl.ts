import { Diet } from "./components";
import type { Ecs, EntityId } from "./ecs";
import type { Rng } from "./rng";
import type { SpatialGrid } from "./spatial";
import { definition, preyOf } from "./speciesData";
import { consumePatch } from "./systems/forage";
import { attemptKill } from "./systems/hunt";
import type { Vec3 } from "./vec3";

/** Attaches player control to `entity`. The entity keeps all its normal components (energy
 * drain, visibility to predators/prey) — possession only swaps who decides its movement. */
export function possess(ecs: Ecs, entity: EntityId): boolean {
  if (!ecs.transforms.has(entity)) return false;
  ecs.playerControlled.add(entity);
  ecs.playerInputs.set(entity, { moveDir: { x: 0, y: 0, z: 0 }, actionRequested: false });
  return true;
}

export function release(ecs: Ecs, entity: EntityId): void {
  ecs.playerControlled.delete(entity);
  ecs.playerInputs.delete(entity);
}

export function setInput(ecs: Ecs, entity: EntityId, moveDir: Vec3, actionRequested: boolean): void {
  const input = ecs.playerInputs.get(entity);
  if (input) {
    input.moveDir = moveDir;
    input.actionRequested = actionRequested;
  }
}

/** Resolves the possessed entity's manual eat/attack action, reusing the same consumption/kill
 * logic the AI foraging and hunting systems use — only the decision to act comes from input. */
export function processAction(ecs: Ecs, grid: SpatialGrid, rng: Rng, entity: EntityId): void {
  const input = ecs.playerInputs.get(entity);
  const requested = input?.actionRequested ?? false;
  if (!requested) return;
  if (input) input.actionRequested = false;

  const species = ecs.speciesTags.get(entity);
  const position = ecs.transforms.get(entity)?.position;
  if (species === undefined || !position) return;

  const def = definition(species);

  switch (def.diet) {
    case Diet.Herbivore: {
      const target = grid.nearestWithin(position, def.catchRadius, (candidate) => ecs.plantGrowths.has(candidate));
      if (target) {
        consumePatch(ecs, target.entity, entity, def.eatEfficiency);
      }
      break;
    }
    case Diet.Carnivore: {
      const preySpecies = preyOf(species);
      const target = grid.nearestWithin(position, def.catchRadius, (candidate) => {
        const candidateSpecies = ecs.speciesTags.get(candidate);
        return candidateSpecies !== undefined && preySpecies.includes(candidateSpecies);
      });
      if (target) {
        attemptKill(ecs, rng, entity, target.entity, def);
      }
      break;
    }
    case Diet.Producer:
      break;
  }
}

/** Convenience marker check used by callers that need to know whether an entity can be
 * possessed at all (must be a mobile animal, not a static plant patch). */
export function isPossessable(ecs: Ecs, entity: EntityId): boolean {
  return ecs.herbivores.has(entity) || ecs.carnivores.has(entity);
}
