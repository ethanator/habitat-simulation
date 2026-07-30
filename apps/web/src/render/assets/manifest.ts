import { Biome, Species } from "@habitat/sim-core";
import type { WildlifeManifest, PropManifest } from "@habitat/render-core";

/**
 * Clip names confirmed by inspecting the downloaded glTF files directly (see
 * assets/LICENSES.md) — all four models share the same base rig/clip set from the
 * Quaternius "Ultimate Animated Animal Pack".
 */
export const WILDLIFE_ASSETS: WildlifeManifest = {
  [Species.Deer]: {
    source: "/models/wildlife/Deer.gltf",
    scale: 1,
    clipNames: { idle: "Idle", walk: "Walk" },
  },
  [Species.Wolf]: {
    source: "/models/wildlife/Wolf.gltf",
    scale: 1,
    clipNames: { idle: "Idle", walk: "Walk" },
  },
  [Species.Alpaca]: {
    source: "/models/wildlife/Alpaca.gltf",
    scale: 1,
    clipNames: { idle: "Idle", walk: "Walk" },
  },
  [Species.Fox]: {
    source: "/models/wildlife/Fox.gltf",
    scale: 1,
    clipNames: { idle: "Idle", walk: "Walk" },
  },
};

/** Static, non-animated terrain dressing from Kenney's CC0 "Mini Forest" pack. */
export const PROP_ASSETS: PropManifest = [
  { source: "/models/props/tree.glb", scaleRange: [0.8, 1.3], biomeAffinity: Biome.Forest },
  { source: "/models/props/tree-high.glb", scaleRange: [0.8, 1.2], biomeAffinity: Biome.Forest },
  { source: "/models/props/rocks-high.glb", scaleRange: [0.7, 1.4], biomeAffinity: Biome.Rocky },
  { source: "/models/props/rocks-low.glb", scaleRange: [0.7, 1.4], biomeAffinity: Biome.Rocky },
  { source: "/models/props/stones.glb", scaleRange: [0.6, 1.2], biomeAffinity: Biome.Rocky },
  { source: "/models/props/plant.glb", scaleRange: [0.8, 1.3] },
];
