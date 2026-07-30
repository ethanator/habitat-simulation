import type { GeneticModifiers, Species } from "./components";
import { definition } from "./speciesData";

/** Effective stats after applying genetic/seasonal/disease modifiers on top of the species
 * baseline. All modifiers are no-ops (1.0) today, but every system reads stats through this
 * resolver rather than `speciesData.definition()` directly, so later phases (genetics, seasons,
 * disease) can intercept these values without changing system logic. */
export interface EffectiveStats {
  moveSpeedWander: number;
  moveSpeedUrgent: number;
  visionRange: number;
  energyDrainPerSecond: number;
}

export function resolve(species: Species, genetics: GeneticModifiers | undefined): EffectiveStats {
  const def = definition(species);
  const g = genetics ?? { speedModifier: 1, visionModifier: 1, energyEfficiencyModifier: 1 };

  const baseDrainPerSecond = Number.isFinite(def.starveSeconds) ? def.maxEnergy / def.starveSeconds : 0;

  return {
    moveSpeedWander: def.moveSpeedWander * g.speedModifier,
    moveSpeedUrgent: def.moveSpeedUrgent * g.speedModifier,
    visionRange: def.visionRange * g.visionModifier,
    energyDrainPerSecond: baseDrainPerSecond / Math.max(g.energyEfficiencyModifier, 0.01),
  };
}

/** Global environment multiplier applied to plant regrowth rate. Constant at 1.0 today; a
 * future seasons pass would drive this from a WorldClock instead. */
export function environmentGrowthMultiplier(): number {
  return 1.0;
}
