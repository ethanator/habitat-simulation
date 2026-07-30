import { LifeStage, ReproState, Species } from "../components";
import type { Ecs, EntityId } from "../ecs";
import type { Rng } from "../rng";
import { spawnAnimal } from "../spawn";
import { definition, type SpeciesDefinition } from "../speciesData";
import { distance, type Vec3 } from "../vec3";

interface Eligible {
  entity: EntityId;
  species: Species;
  position: Vec3;
}

interface FinishedGestation {
  parent: EntityId;
  mate: EntityId | null;
  species: Species;
  position: Vec3;
}

export function run(ecs: Ecs, rng: Rng, dt: number): void {
  const finished = advanceTimersAndGestation(ecs, dt);
  for (const f of finished) {
    const def = definition(f.species);
    finishGestation(ecs, rng, f.parent, f.mate, f.species, f.position, def);
  }
  pairNewMates(ecs);
}

function advanceTimersAndGestation(ecs: Ecs, dt: number): FinishedGestation[] {
  const finished: FinishedGestation[] = [];
  for (const [entity, repro] of ecs.reproductions) {
    const species = ecs.speciesTags.get(entity);
    const transform = ecs.transforms.get(entity);
    if (species === undefined || !transform) continue;

    if (repro.state === ReproState.Gestating) {
      repro.gestationRemaining -= dt;
      if (repro.gestationRemaining <= 0) {
        finished.push({ parent: entity, mate: repro.mate, species, position: transform.position });
      }
    } else if (repro.state === ReproState.Cooldown) {
      repro.cooldownRemaining -= dt;
      if (repro.cooldownRemaining <= 0) {
        repro.state = ReproState.Ineligible;
      }
    }
  }
  return finished;
}

function finishGestation(
  ecs: Ecs,
  rng: Rng,
  parent: EntityId,
  mate: EntityId | null,
  species: Species,
  position: Vec3,
  def: SpeciesDefinition,
): void {
  let currentPopulation = 0;
  for (const tag of ecs.speciesTags.values()) {
    if (tag === species) currentPopulation++;
  }
  const room = Math.max(0, def.softPopulationCap - currentPopulation);
  const litter = room === 0 ? 0 : Math.min(rng.rangeU32(def.litterSizeMin, def.litterSizeMax), room);

  for (let i = 0; i < litter; i++) {
    const offset: Vec3 = { x: rng.rangeF32(-6, 6), y: 0, z: rng.rangeF32(-6, 6) };
    spawnAnimal(ecs, species, { x: position.x + offset.x, y: 0, z: position.z + offset.z }, rng);
  }

  for (const entity of [parent, mate]) {
    if (entity === null) continue;
    const repro = ecs.reproductions.get(entity);
    if (repro) {
      repro.state = ReproState.Cooldown;
      repro.cooldownRemaining = def.reproductionCooldownSeconds;
      repro.mate = null;
      repro.gestationRemaining = 0;
    }
    const energy = ecs.energies.get(entity);
    if (energy) {
      energy.current = Math.max(energy.current - def.reproductionEnergyCostPct * def.maxEnergy, 1.0);
    }
  }
}

/** Greedy nearest-neighbor pairing within each species' mating radius. Population sizes stay
 * small (tens, capped by `softPopulationCap`), so O(n^2) per tick is not a concern. */
function pairNewMates(ecs: Ecs): void {
  const candidates: Eligible[] = [];
  for (const [entity, repro] of ecs.reproductions) {
    const species = ecs.speciesTags.get(entity);
    const transform = ecs.transforms.get(entity);
    const energy = ecs.energies.get(entity);
    const age = ecs.ages.get(entity);
    if (species === undefined || !transform || !energy || !age) continue;

    const def = definition(species);
    const eligible =
      repro.mate === null &&
      (repro.state === ReproState.Ineligible || repro.state === ReproState.Eligible) &&
      repro.cooldownRemaining <= 0 &&
      age.stage !== LifeStage.Juvenile &&
      energy.current / energy.max >= def.reproductionEnergyThresholdPct;

    if (eligible) {
      candidates.push({ entity, species, position: transform.position });
    }
  }

  const paired = new Set<EntityId>();

  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i];
    if (paired.has(a.entity)) continue;
    const def = definition(a.species);
    let best: { index: number; dist: number } | undefined;

    for (let j = i + 1; j < candidates.length; j++) {
      const b = candidates[j];
      if (paired.has(b.entity) || b.species !== a.species) continue;
      const dist = distance(a.position, b.position);
      if (dist <= def.matingRadius && (!best || dist < best.dist)) {
        best = { index: j, dist };
      }
    }

    if (best) {
      const b = candidates[best.index];
      paired.add(a.entity);
      paired.add(b.entity);
      const reproA = ecs.reproductions.get(a.entity);
      if (reproA) {
        reproA.state = ReproState.Gestating;
        reproA.gestationRemaining = def.gestationSeconds;
        reproA.mate = b.entity;
      }
      const reproB = ecs.reproductions.get(b.entity);
      if (reproB) {
        reproB.state = ReproState.Gestating;
        reproB.gestationRemaining = def.gestationSeconds;
        reproB.mate = a.entity;
      }
    }
  }
}
