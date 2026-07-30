// Mirrors `sim::Species::as_u8()` in crates/sim/src/components.rs — kept in sync by hand.
export enum Species {
  Grass = 0,
  Alpaca = 1,
  Deer = 2,
  Wolf = 3,
  Fox = 4,
}

export const SPECIES_NAMES: Record<Species, string> = {
  [Species.Grass]: "Grass",
  [Species.Alpaca]: "Alpaca",
  [Species.Deer]: "Deer",
  [Species.Wolf]: "Wolf",
  [Species.Fox]: "Fox",
};

export const MAX_EXPORT_ENTITIES = 4096;

// Mirrors `sim::biome::Biome::as_u8()` in crates/sim/src/biome.rs — kept in sync by hand.
export enum Biome {
  Grassland = 0,
  Forest = 1,
  Rocky = 2,
}

export interface BiomeZone {
  biome: Biome;
  x: number;
  z: number;
  radius: number;
}
