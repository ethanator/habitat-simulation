import init, { SimHandle } from "./pkg/sim.js";
import type { Biome, BiomeZone } from "./simTypes";

export interface LoadedSim {
  handle: SimHandle;
  memory: WebAssembly.Memory;
}

export async function loadSim(config: {
  halfExtent: number;
  grassPatches: number;
  alpacas: number;
  deer: number;
  wolves: number;
  foxes: number;
  seed: number;
}): Promise<LoadedSim> {
  const wasmExports = await init();
  const handle = new SimHandle(
    config.halfExtent,
    config.grassPatches,
    config.alpacas,
    config.deer,
    config.wolves,
    config.foxes,
    config.seed,
  );
  return { handle, memory: wasmExports.memory as WebAssembly.Memory };
}

/**
 * Biome zones are static for the whole run, so this is read once after load rather than
 * every frame like `readFrame` in simBridge.ts.
 */
export function readBiomeZones(handle: SimHandle): BiomeZone[] {
  const count = handle.biome_zone_count();
  const zones: BiomeZone[] = [];
  for (let i = 0; i < count; i++) {
    zones.push({
      biome: handle.biome_zone_kind(i) as Biome,
      x: handle.biome_zone_x(i),
      z: handle.biome_zone_z(i),
      radius: handle.biome_zone_radius(i),
    });
  }
  return zones;
}
