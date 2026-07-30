import type { Rng } from "./rng";
import { type Vec3, distanceSquared } from "./vec3";

const FOREST_ZONE_COUNT = 3;
const ROCKY_ZONE_COUNT = 2;
const ZONE_RADIUS_MIN = 8.0;
const ZONE_RADIUS_MAX = 16.0;

export enum Biome {
  Grassland = 0,
  Forest = 1,
  Rocky = 2,
}

export function biomeAsU8(biome: Biome): number {
  return biome;
}

/** Applied to both wander and urgent movement speed. */
export function moveSpeedMultiplier(biome: Biome): number {
  switch (biome) {
    case Biome.Grassland:
      return 1.0;
    case Biome.Forest:
      return 0.85;
    case Biome.Rocky:
      return 0.8;
  }
}

/** Applied to vision/detection range — dense cover shortens sightlines for whoever stands in
 * it, both hunter and hunted, producing a refuge effect without a two-position lookup. */
export function visionMultiplier(biome: Biome): number {
  switch (biome) {
    case Biome.Grassland:
      return 1.0;
    case Biome.Forest:
      return 0.75;
    case Biome.Rocky:
      return 1.0;
  }
}

export function plantGrowthMultiplier(biome: Biome): number {
  switch (biome) {
    case Biome.Grassland:
      return 1.15;
    case Biome.Forest:
      return 0.75;
    case Biome.Rocky:
      return 0.4;
  }
}

export interface BiomeZone {
  biome: Biome;
  center: Vec3;
  radius: number;
}

/** Static set of circular biome zones generated once per world seed. A handful of zones is
 * enough at this habitat's scale and avoids the bulk per-cell export buffer a full grid would
 * need. */
export class BiomeMap {
  constructor(public zones: BiomeZone[]) {}

  static generate(rng: Rng, halfExtent: number): BiomeMap {
    const zones: BiomeZone[] = [];
    for (let i = 0; i < FOREST_ZONE_COUNT; i++) {
      zones.push(randomZone(rng, halfExtent, Biome.Forest));
    }
    for (let i = 0; i < ROCKY_ZONE_COUNT; i++) {
      zones.push(randomZone(rng, halfExtent, Biome.Rocky));
    }
    return new BiomeMap(zones);
  }

  /** The first zone containing `pos` wins; points outside every zone default to Grassland. */
  biomeAt(pos: Vec3): Biome {
    for (const zone of this.zones) {
      if (distanceSquared(pos, zone.center) <= zone.radius * zone.radius) {
        return zone.biome;
      }
    }
    return Biome.Grassland;
  }
}

function randomZone(rng: Rng, halfExtent: number, biome: Biome): BiomeZone {
  return {
    biome,
    center: {
      x: rng.rangeF32(-halfExtent, halfExtent),
      y: 0,
      z: rng.rangeF32(-halfExtent, halfExtent),
    },
    radius: rng.rangeF32(ZONE_RADIUS_MIN, ZONE_RADIUS_MAX),
  };
}
