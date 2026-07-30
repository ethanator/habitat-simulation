import type { BiomeMap } from "./biome";
import { plantGrowthMultiplier } from "./biome";
import {
  Diet,
  LifeStage,
  Species,
  defaultAIState,
  defaultGeneticModifiers,
  defaultReproduction,
} from "./components";
import type { Ecs, EntityId } from "./ecs";
import type { Rng } from "./rng";
import { definition } from "./speciesData";
import type { Vec3 } from "./vec3";

export function spawnAnimal(ecs: Ecs, species: Species, position: Vec3, rng: Rng): EntityId {
  const def = definition(species);
  const entity = ecs.allocate();

  ecs.transforms.set(entity, { position, heading: rng.rangeF32(0, Math.PI * 2) });
  ecs.speciesTags.set(entity, species);
  ecs.healths.set(entity, { current: def.maxHealth, max: def.maxHealth });
  ecs.ages.set(entity, { seconds: 0, stage: LifeStage.Juvenile });
  ecs.energies.set(entity, { current: def.maxEnergy * 0.5, max: def.maxEnergy });
  ecs.reproductions.set(entity, defaultReproduction());
  ecs.aiStates.set(entity, defaultAIState());
  ecs.perceptions.set(entity, { visionRange: def.visionRange });
  ecs.geneticModifiers.set(entity, defaultGeneticModifiers());

  switch (def.diet) {
    case Diet.Herbivore:
      ecs.herbivores.set(entity, { forageTarget: null });
      break;
    case Diet.Carnivore:
      ecs.carnivores.set(entity, { huntTarget: null, chaseTimer: 0, catchAttemptCooldown: 0 });
      break;
    case Diet.Producer:
      break;
  }

  return entity;
}

/** Used only to seed the initial population. Ages are randomized across the adult range
 * (rather than all starting at the same just-turned-adult age) so the founder cohort doesn't
 * share one synchronized old-age expiry date later on. */
export function spawnAdult(ecs: Ecs, species: Species, position: Vec3, rng: Rng): EntityId {
  const entity = spawnAnimal(ecs, species, position, rng);
  const def = definition(species);

  const age = ecs.ages.get(entity);
  if (age) {
    // Jitter within early adulthood only — spreading this across the full adult..elder range
    // would start a chunk of founders already at the elder threshold, triggering the old-age
    // hazard almost immediately instead of desynchronizing it.
    age.seconds = def.adultAgeSeconds + rng.rangeF32(1, 60);
    age.stage = LifeStage.Adult;
  }
  const energy = ecs.energies.get(entity);
  if (energy) {
    energy.current = energy.max * 0.85;
  }
  return entity;
}

export function spawnPlantPatch(ecs: Ecs, position: Vec3, rng: Rng, biomeMap: BiomeMap): EntityId {
  const entity = ecs.allocate();
  const biome = biomeMap.biomeAt(position);

  ecs.transforms.set(entity, { position, heading: 0 });
  ecs.speciesTags.set(entity, Species.Grass);
  ecs.plantGrowths.set(entity, {
    growthStage: rng.rangeF32(0.4, 1.0),
    growthRatePerSecond: 1.0 / 25.0,
    growthMultiplier: plantGrowthMultiplier(biome),
    biomassValue: 40.0,
  });

  return entity;
}
