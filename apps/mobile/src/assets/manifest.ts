import { Biome, Species } from "@habitat/sim-core";
import type { WildlifeManifest, PropManifest } from "@habitat/render-core";

/**
 * Same species/clip data as apps/web's manifest, but `source` is a Metro `require()` module
 * reference (resolved to a local file via `expo-asset`) instead of a URL string — and the
 * wildlife models are `.glb`, not `.gltf`: parsing a `.gltf`'s embedded base64 buffers hits a
 * `RangeError` under Hermes (see the mobile-port plan's rendering-spike notes), so these were
 * converted with `gltf-pipeline -b` ahead of time.
 */
export const WILDLIFE_ASSETS: WildlifeManifest = {
  [Species.Deer]: {
    source: require("../../assets/models/wildlife/Deer.glb"),
    scale: 1,
    clipNames: { idle: "Idle", walk: "Walk" },
  },
  [Species.Wolf]: {
    source: require("../../assets/models/wildlife/Wolf.glb"),
    scale: 1,
    clipNames: { idle: "Idle", walk: "Walk" },
  },
  [Species.Alpaca]: {
    source: require("../../assets/models/wildlife/Alpaca.glb"),
    scale: 1,
    clipNames: { idle: "Idle", walk: "Walk" },
  },
  [Species.Fox]: {
    source: require("../../assets/models/wildlife/Fox.glb"),
    scale: 1,
    clipNames: { idle: "Idle", walk: "Walk" },
  },
};

export const PROP_ASSETS: PropManifest = [
  { source: require("../../assets/models/props/tree.glb"), scaleRange: [0.8, 1.3], biomeAffinity: Biome.Forest },
  { source: require("../../assets/models/props/tree-high.glb"), scaleRange: [0.8, 1.2], biomeAffinity: Biome.Forest },
  { source: require("../../assets/models/props/rocks-high.glb"), scaleRange: [0.7, 1.4], biomeAffinity: Biome.Rocky },
  { source: require("../../assets/models/props/rocks-low.glb"), scaleRange: [0.7, 1.4], biomeAffinity: Biome.Rocky },
  { source: require("../../assets/models/props/stones.glb"), scaleRange: [0.6, 1.2], biomeAffinity: Biome.Rocky },
  { source: require("../../assets/models/props/plant.glb"), scaleRange: [0.8, 1.3] },
];
