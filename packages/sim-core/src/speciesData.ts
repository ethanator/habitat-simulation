import { Diet, Species } from "./components";

export interface SpeciesDefinition {
  species: Species;
  diet: Diet;

  maxHealth: number;
  maxEnergy: number;
  /** Full-to-empty starve time (seconds) is the tuning knob; drain rate is derived at lookup time. */
  starveSeconds: number;

  moveSpeedWander: number;
  moveSpeedUrgent: number;
  visionRange: number;
  catchRadius: number;

  adultAgeSeconds: number;
  elderAgeSeconds: number;
  maxLifespanSeconds: number;

  reproductionEnergyThresholdPct: number;
  reproductionEnergyCostPct: number;
  reproductionCooldownSeconds: number;
  gestationSeconds: number;
  matingRadius: number;
  litterSizeMin: number;
  litterSizeMax: number;

  forageTriggerPct: number;
  eatDurationSeconds: number;
  eatEfficiency: number;

  maxChaseSeconds: number;
  huntSuccessChance: number;
  energyGainPerMealPct: number;

  softPopulationCap: number;
}

export const GRASS: SpeciesDefinition = {
  species: Species.Grass,
  diet: Diet.Producer,
  maxHealth: 1.0,
  maxEnergy: 1.0,
  starveSeconds: Infinity,
  moveSpeedWander: 0.0,
  moveSpeedUrgent: 0.0,
  visionRange: 0.0,
  catchRadius: 1.5,
  adultAgeSeconds: 0.0,
  elderAgeSeconds: 0.0,
  maxLifespanSeconds: Infinity,
  reproductionEnergyThresholdPct: 0.0,
  reproductionEnergyCostPct: 0.0,
  reproductionCooldownSeconds: 0.0,
  gestationSeconds: 0.0,
  matingRadius: 0.0,
  litterSizeMin: 0,
  litterSizeMax: 0,
  forageTriggerPct: 0.0,
  eatDurationSeconds: 0.0,
  eatEfficiency: 0.0,
  maxChaseSeconds: 0.0,
  huntSuccessChance: 0.0,
  energyGainPerMealPct: 0.0,
  softPopulationCap: 0,
};

export const ALPACA: SpeciesDefinition = {
  species: Species.Alpaca,
  diet: Diet.Herbivore,
  maxHealth: 20.0,
  maxEnergy: 100.0,
  starveSeconds: 120.0,
  moveSpeedWander: 1.6,
  moveSpeedUrgent: 4.5,
  visionRange: 12.0,
  catchRadius: 1.0,
  adultAgeSeconds: 20.0,
  elderAgeSeconds: 200.0,
  maxLifespanSeconds: 420.0,
  reproductionEnergyThresholdPct: 0.75,
  reproductionEnergyCostPct: 0.25,
  reproductionCooldownSeconds: 30.0,
  gestationSeconds: 12.0,
  matingRadius: 5.0,
  litterSizeMin: 2,
  litterSizeMax: 4,
  forageTriggerPct: 0.85,
  eatDurationSeconds: 2.0,
  eatEfficiency: 1.0,
  maxChaseSeconds: 12.0,
  huntSuccessChance: 0.6,
  energyGainPerMealPct: 0.5,
  softPopulationCap: 55,
};

export const DEER: SpeciesDefinition = {
  species: Species.Deer,
  diet: Diet.Herbivore,
  maxHealth: 40.0,
  maxEnergy: 150.0,
  starveSeconds: 240.0,
  moveSpeedWander: 1.8,
  moveSpeedUrgent: 4.8,
  visionRange: 16.0,
  catchRadius: 1.2,
  adultAgeSeconds: 30.0,
  elderAgeSeconds: 300.0,
  maxLifespanSeconds: 600.0,
  reproductionEnergyThresholdPct: 0.75,
  reproductionEnergyCostPct: 0.25,
  reproductionCooldownSeconds: 90.0,
  gestationSeconds: 15.0,
  matingRadius: 6.0,
  litterSizeMin: 1,
  litterSizeMax: 2,
  forageTriggerPct: 0.85,
  eatDurationSeconds: 3.0,
  eatEfficiency: 1.0,
  maxChaseSeconds: 15.0,
  huntSuccessChance: 0.6,
  energyGainPerMealPct: 0.5,
  softPopulationCap: 24,
};

export const WOLF: SpeciesDefinition = {
  species: Species.Wolf,
  diet: Diet.Carnivore,
  maxHealth: 60.0,
  maxEnergy: 180.0,
  starveSeconds: 320.0,
  moveSpeedWander: 2.0,
  moveSpeedUrgent: 5.0,
  visionRange: 20.0,
  catchRadius: 1.5,
  adultAgeSeconds: 30.0,
  elderAgeSeconds: 400.0,
  maxLifespanSeconds: 520.0,
  reproductionEnergyThresholdPct: 0.8,
  reproductionEnergyCostPct: 0.3,
  reproductionCooldownSeconds: 150.0,
  gestationSeconds: 18.0,
  matingRadius: 8.0,
  litterSizeMin: 1,
  litterSizeMax: 2,
  forageTriggerPct: 0.85,
  eatDurationSeconds: 0.0,
  eatEfficiency: 0.0,
  maxChaseSeconds: 18.0,
  huntSuccessChance: 0.65,
  energyGainPerMealPct: 0.6,
  softPopulationCap: 6,
};

export const FOX: SpeciesDefinition = {
  species: Species.Fox,
  diet: Diet.Carnivore,
  maxHealth: 30.0,
  maxEnergy: 90.0,
  starveSeconds: 200.0,
  moveSpeedWander: 1.8,
  moveSpeedUrgent: 5.5,
  visionRange: 14.0,
  catchRadius: 1.0,
  adultAgeSeconds: 20.0,
  elderAgeSeconds: 180.0,
  maxLifespanSeconds: 300.0,
  reproductionEnergyThresholdPct: 0.8,
  reproductionEnergyCostPct: 0.25,
  reproductionCooldownSeconds: 90.0,
  gestationSeconds: 14.0,
  matingRadius: 6.0,
  litterSizeMin: 1,
  litterSizeMax: 3,
  forageTriggerPct: 0.85,
  eatDurationSeconds: 0.0,
  eatEfficiency: 0.0,
  maxChaseSeconds: 14.0,
  huntSuccessChance: 0.3,
  energyGainPerMealPct: 0.55,
  softPopulationCap: 6,
};

export function definition(species: Species): SpeciesDefinition {
  switch (species) {
    case Species.Grass:
      return GRASS;
    case Species.Alpaca:
      return ALPACA;
    case Species.Deer:
      return DEER;
    case Species.Wolf:
      return WOLF;
    case Species.Fox:
      return FOX;
  }
}

/** Predators this species should flee from. */
export function predatorsOf(species: Species): Species[] {
  switch (species) {
    case Species.Grass:
      return [];
    case Species.Alpaca:
      return [Species.Wolf, Species.Fox];
    case Species.Deer:
      return [Species.Wolf];
    case Species.Wolf:
      return [];
    case Species.Fox:
      return [];
  }
}

/** Prey this species hunts (empty for non-carnivores). */
export function preyOf(species: Species): Species[] {
  switch (species) {
    case Species.Wolf:
      return [Species.Alpaca, Species.Deer];
    case Species.Fox:
      return [Species.Alpaca];
    default:
      return [];
  }
}
