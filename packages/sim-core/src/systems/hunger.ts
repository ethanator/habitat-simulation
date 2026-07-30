import { LifeStage } from "../components";
import type { Ecs } from "../ecs";
import { resolve } from "../statResolver";
import { definition } from "../speciesData";

export function run(ecs: Ecs, dt: number): void {
  for (const [entity, species] of ecs.speciesTags) {
    const energy = ecs.energies.get(entity);
    if (!energy) continue;
    const genetics = ecs.geneticModifiers.get(entity);
    const stats = resolve(species, genetics);
    energy.current = Math.max(energy.current - stats.energyDrainPerSecond * dt, 0);
  }

  for (const [entity, species] of ecs.speciesTags) {
    const age = ecs.ages.get(entity);
    if (!age) continue;
    age.seconds += dt;
    const def = definition(species);
    age.stage =
      age.seconds >= def.elderAgeSeconds
        ? LifeStage.Elder
        : age.seconds >= def.adultAgeSeconds
          ? LifeStage.Adult
          : LifeStage.Juvenile;
  }
}
