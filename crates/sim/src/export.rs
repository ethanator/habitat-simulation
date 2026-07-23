use crate::components::{Energy, Health, PlantGrowth, SpeciesTag, Transform};

pub const MAX_EXPORT_ENTITIES: usize = 4096;

/// Flat struct-of-arrays buffers synced from the ECS once per tick. This is the only data
/// that crosses the wasm/JS boundary each frame, and it crosses as raw memory (typed-array
/// views), not per-field bindgen calls — see `sim-wasm`'s pointer/len getters.
pub struct ExportBuffers {
    pub positions: Vec<f32>,   // len = MAX * 3 (x,y,z)
    pub headings: Vec<f32>,    // len = MAX
    pub species: Vec<u8>,      // len = MAX
    pub health_pct: Vec<f32>,  // len = MAX (growth_stage for plants)
    pub entity_bits: Vec<u64>, // len = MAX, hecs::Entity::to_bits()
    pub alive_count: u32,
}

impl ExportBuffers {
    pub fn new() -> Self {
        Self {
            positions: vec![0.0; MAX_EXPORT_ENTITIES * 3],
            headings: vec![0.0; MAX_EXPORT_ENTITIES],
            species: vec![0; MAX_EXPORT_ENTITIES],
            health_pct: vec![0.0; MAX_EXPORT_ENTITIES],
            entity_bits: vec![0; MAX_EXPORT_ENTITIES],
            alive_count: 0,
        }
    }

    pub fn sync(&mut self, world: &hecs::World) {
        let mut i = 0usize;
        for (entity, (transform, tag)) in world.query::<(&Transform, &SpeciesTag)>().iter() {
            if i >= MAX_EXPORT_ENTITIES {
                break;
            }
            self.positions[i * 3] = transform.position.x;
            self.positions[i * 3 + 1] = transform.position.y;
            self.positions[i * 3 + 2] = transform.position.z;
            self.headings[i] = transform.heading;
            self.species[i] = tag.0.as_u8();
            self.entity_bits[i] = entity.to_bits().get();

            self.health_pct[i] = if let Ok(health) = world.get::<&Health>(entity) {
                if let Ok(energy) = world.get::<&Energy>(entity) {
                    (health.current / health.max).min(energy.current / energy.max)
                } else {
                    health.current / health.max
                }
            } else if let Ok(growth) = world.get::<&PlantGrowth>(entity) {
                growth.growth_stage
            } else {
                1.0
            };

            i += 1;
        }
        self.alive_count = i as u32;
    }
}
