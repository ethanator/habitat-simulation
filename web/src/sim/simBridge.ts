import type { SimHandle } from "./pkg/sim.js";

export interface SimFrame {
  aliveCount: number;
  positions: Float32Array; // index as positions[i*3 + {0,1,2}] for i in [0, aliveCount)
  headings: Float32Array;
  species: Uint8Array;
  healthPct: Float32Array;
  entityBits: BigUint64Array;
}

/**
 * Re-derives typed-array views into wasm linear memory every call rather than caching them —
 * if the wasm module's memory ever grows (`memory.grow`, which can be triggered by unrelated
 * allocations), a cached view would silently read a detached buffer. Re-wrapping `memory.buffer`
 * each frame is cheap (no copy) and avoids that whole bug class. Views cover the full fixed
 * capacity (see `MAX_EXPORT_ENTITIES`); callers only read the first `aliveCount` entries.
 */
export function readFrame(handle: SimHandle, memory: WebAssembly.Memory): SimFrame {
  const aliveCount = handle.alive_count();
  const buffer = memory.buffer;
  const capacity = handle.positions_len() / 3;

  return {
    aliveCount,
    positions: new Float32Array(buffer, handle.positions_ptr(), capacity * 3),
    headings: new Float32Array(buffer, handle.headings_ptr(), capacity),
    species: new Uint8Array(buffer, handle.species_ptr(), capacity),
    healthPct: new Float32Array(buffer, handle.health_pct_ptr(), capacity),
    entityBits: new BigUint64Array(buffer, handle.entity_bits_ptr(), capacity),
  };
}
