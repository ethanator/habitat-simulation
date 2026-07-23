/// Small deterministic xorshift64 PRNG. Avoids pulling in `rand`+`getrandom`, which needs extra
/// feature wiring to work under wasm32-unknown-unknown — not worth it for gameplay randomness.
pub struct Rng(u64);

impl Rng {
    pub fn new(seed: u64) -> Self {
        Self(if seed == 0 { 0x9E3779B97F4A7C15 } else { seed })
    }

    fn next_u64(&mut self) -> u64 {
        let mut x = self.0;
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
        self.0 = x;
        x
    }

    /// Uniform float in [0, 1).
    pub fn next_f32(&mut self) -> f32 {
        (self.next_u64() >> 40) as f32 / (1u64 << 24) as f32
    }

    pub fn range_f32(&mut self, min: f32, max: f32) -> f32 {
        min + self.next_f32() * (max - min)
    }

    pub fn range_u32(&mut self, min: u32, max_inclusive: u32) -> u32 {
        if max_inclusive <= min {
            return min;
        }
        min + (self.next_u64() % (max_inclusive - min + 1) as u64) as u32
    }

    pub fn chance(&mut self, probability: f32) -> bool {
        self.next_f32() < probability
    }
}
