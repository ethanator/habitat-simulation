import { Biome, Species } from "../../sim/simTypes";

export interface WildlifeAsset {
  modelPath: string;
  scale: number;
  clipNames: {
    idle: string;
    walk: string;
  };
}

/**
 * Clip names confirmed by inspecting the downloaded glTF files directly (see
 * assets/LICENSES.md) — all four models share the same base rig/clip set from the
 * Quaternius "Ultimate Animated Animal Pack".
 */
export const WILDLIFE_ASSETS: Partial<Record<Species, WildlifeAsset>> = {
  [Species.Deer]: {
    modelPath: "/models/wildlife/Deer.gltf",
    scale: 1,
    clipNames: { idle: "Idle", walk: "Walk" },
  },
  [Species.Wolf]: {
    modelPath: "/models/wildlife/Wolf.gltf",
    scale: 1,
    clipNames: { idle: "Idle", walk: "Walk" },
  },
  [Species.Alpaca]: {
    modelPath: "/models/wildlife/Alpaca.gltf",
    scale: 1,
    clipNames: { idle: "Idle", walk: "Walk" },
  },
  [Species.Fox]: {
    modelPath: "/models/wildlife/Fox.gltf",
    scale: 1,
    clipNames: { idle: "Idle", walk: "Walk" },
  },
};

export interface PropAsset {
  modelPath: string;
  scaleRange: [number, number];
  /** When set, most instances sample positions inside zones of this biome (see terrain.ts). */
  biomeAffinity?: Biome;
}

/** Static, non-animated terrain dressing from Kenney's CC0 "Mini Forest" pack. */
export const PROP_ASSETS: PropAsset[] = [
  { modelPath: "/models/props/tree.glb", scaleRange: [0.8, 1.3], biomeAffinity: Biome.Forest },
  { modelPath: "/models/props/tree-high.glb", scaleRange: [0.8, 1.2], biomeAffinity: Biome.Forest },
  { modelPath: "/models/props/rocks-high.glb", scaleRange: [0.7, 1.4], biomeAffinity: Biome.Rocky },
  { modelPath: "/models/props/rocks-low.glb", scaleRange: [0.7, 1.4], biomeAffinity: Biome.Rocky },
  { modelPath: "/models/props/stones.glb", scaleRange: [0.6, 1.2], biomeAffinity: Biome.Rocky },
  { modelPath: "/models/props/plant.glb", scaleRange: [0.8, 1.3] },
];
