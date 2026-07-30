import type { Biome, Species } from "@habitat/sim-core";

/**
 * Shape of the per-species/per-prop asset manifest — shared between platforms. The concrete
 * `source` values are NOT shared: web uses URL strings, native uses `require()` module
 * references (resolved via `expo-asset`), which are fundamentally different reference types.
 * Each app (`apps/web`, `apps/mobile`) owns its own manifest data using these shapes.
 */
export interface WildlifeAsset {
  source: unknown;
  scale: number;
  clipNames: {
    idle: string;
    walk: string;
  };
}

export type WildlifeManifest = Partial<Record<Species, WildlifeAsset>>;

export interface PropAsset {
  source: unknown;
  scaleRange: [number, number];
  /** When set, most instances sample positions inside zones of this biome (see terrain.ts). */
  biomeAffinity?: Biome;
}

export type PropManifest = PropAsset[];
