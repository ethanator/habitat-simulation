const MASK64 = (1n << 64n) - 1n;
const TWO_POW_24 = 16777216; // 1u64 << 24, as used by nextF32's divisor

/**
 * Direct port of the Rust xorshift64 PRNG (crates/sim/src/rng.ts) using BigInt so the 64-bit
 * shift/xor wraparound matches exactly — this is what lets a TS run and a Rust run started from
 * the same seed produce identical random draws for cross-checking the port.
 *
 * Note: exact draw-for-draw parity only holds while every upstream float computation also
 * matches bit-for-bit. Rust's sim does all math in f32; this port uses plain JS numbers (f64),
 * so long-running sessions will eventually diverge in the low bits and, downstream, in which
 * side of a `chance()` roll an entity lands on. Short runs (tens of ticks) should match closely;
 * long runs should be compared on aggregate/qualitative behavior (population bounds, no
 * extinction regressions), not bit-exact equality.
 */
export class Rng {
  private state: bigint;

  constructor(seed: bigint) {
    this.state = seed === 0n ? 0x9e3779b97f4a7c15n : seed & MASK64;
  }

  private nextU64(): bigint {
    let x = this.state;
    x = (x ^ (x << 13n)) & MASK64;
    x = x ^ (x >> 7n);
    x = (x ^ (x << 17n)) & MASK64;
    this.state = x;
    return x;
  }

  /** Uniform float in [0, 1). */
  nextF32(): number {
    const shifted = this.nextU64() >> 40n;
    return Number(shifted) / TWO_POW_24;
  }

  rangeF32(min: number, max: number): number {
    return min + this.nextF32() * (max - min);
  }

  rangeU32(min: number, maxInclusive: number): number {
    if (maxInclusive <= min) {
      return min;
    }
    const span = BigInt(maxInclusive - min + 1);
    return min + Number(this.nextU64() % span);
  }

  chance(probability: number): boolean {
    return this.nextF32() < probability;
  }
}
