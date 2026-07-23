use wasm_bindgen::prelude::*;

use sim::components::{Health, Energy};
use sim::{Species, World, WorldConfig};

fn species_from_u8(code: u8) -> Option<Species> {
    match code {
        0 => Some(Species::Grass),
        1 => Some(Species::Alpaca),
        2 => Some(Species::Deer),
        3 => Some(Species::Wolf),
        4 => Some(Species::Fox),
        _ => None,
    }
}

/// Thin wasm-bindgen shim over `sim::World`. Keeps the bindgen macro surface small and
/// exposes per-frame entity data as raw wasm-memory pointers (not per-field calls or JSON) —
/// see `positions_ptr`/`positions_len` etc. and `web/src/sim/simBridge.ts` on the JS side.
#[wasm_bindgen]
pub struct SimHandle {
    world: World,
}

#[wasm_bindgen]
impl SimHandle {
    #[wasm_bindgen(constructor)]
    pub fn new(
        half_extent: f32,
        grass_patches: u32,
        alpacas: u32,
        deer: u32,
        wolves: u32,
        foxes: u32,
        seed: u32,
    ) -> SimHandle {
        console_error_panic_hook::set_once();
        let world = World::new(WorldConfig {
            half_extent,
            grass_patches,
            alpacas,
            deer,
            wolves,
            foxes,
            seed: seed as u64,
        });
        SimHandle { world }
    }

    pub fn tick(&mut self, real_dt: f32) {
        self.world.tick(real_dt);
    }

    pub fn set_time_scale(&mut self, scale: f32) {
        self.world.time_scale = scale;
    }

    pub fn set_paused(&mut self, paused: bool) {
        self.world.paused = paused;
    }

    pub fn alive_count(&self) -> u32 {
        self.world.export.alive_count
    }

    pub fn positions_ptr(&self) -> u32 {
        self.world.export.positions.as_ptr() as u32
    }

    pub fn positions_len(&self) -> u32 {
        self.world.export.positions.len() as u32
    }

    pub fn headings_ptr(&self) -> u32 {
        self.world.export.headings.as_ptr() as u32
    }

    pub fn species_ptr(&self) -> u32 {
        self.world.export.species.as_ptr() as u32
    }

    pub fn health_pct_ptr(&self) -> u32 {
        self.world.export.health_pct.as_ptr() as u32
    }

    pub fn entity_bits_ptr(&self) -> u32 {
        self.world.export.entity_bits.as_ptr() as u32
    }

    pub fn population_count(&self, species_code: u8) -> u32 {
        species_from_u8(species_code)
            .map(|s| self.world.population_count(s))
            .unwrap_or(0)
    }

    /// Returns 0 (an invalid hecs handle) when nothing is possessed — JS treats 0 as "none".
    pub fn possessed_entity_bits(&self) -> u64 {
        self.world
            .possessed_entity()
            .map(|e| e.to_bits().get())
            .unwrap_or(0)
    }

    pub fn possession_just_ended(&self) -> bool {
        self.world.possession_just_ended()
    }

    pub fn possess(&mut self, entity_bits: u64) -> bool {
        match self.world.find_entity(entity_bits) {
            Some(entity) => self.world.possess(entity),
            None => false,
        }
    }

    pub fn release_possession(&mut self) {
        self.world.release_possession();
    }

    pub fn set_player_input(&mut self, entity_bits: u64, dx: f32, dz: f32, action: bool) {
        if let Some(entity) = self.world.find_entity(entity_bits) {
            self.world
                .set_player_input(entity, glam::Vec3::new(dx, 0.0, dz), action);
        }
    }

    pub fn pick_entity_at(&self, x: f32, z: f32, max_distance: f32) -> u64 {
        let point = glam::Vec3::new(x, 0.0, z);
        let export = &self.world.export;
        let mut best: Option<(u64, f32)> = None;
        for i in 0..export.alive_count as usize {
            let species = export.species[i];
            if species == Species::Grass.as_u8() {
                continue; // plants aren't possessable
            }
            let pos = glam::Vec3::new(
                export.positions[i * 3],
                export.positions[i * 3 + 1],
                export.positions[i * 3 + 2],
            );
            let dist = point.distance(pos);
            if dist <= max_distance && best.map_or(true, |(_, best_dist)| dist < best_dist) {
                best = Some((export.entity_bits[i], dist));
            }
        }
        best.map(|(bits, _)| bits).unwrap_or(0)
    }

    pub fn spawn_species(&mut self, species_code: u8, x: f32, z: f32) -> u64 {
        match species_from_u8(species_code) {
            Some(species) => {
                let entity = self.world.spawn_species(species, glam::Vec3::new(x, 0.0, z));
                entity.to_bits().get()
            }
            None => 0,
        }
    }

    pub fn despawn(&mut self, entity_bits: u64) {
        if let Some(entity) = self.world.find_entity(entity_bits) {
            self.world.despawn(entity);
        }
    }

    /// Per-entity detail for the HUD when something is selected/possessed — deliberately not
    /// part of the bulk per-frame arrays above, since it's needed for at most one entity a frame.
    pub fn entity_health_pct(&self, entity_bits: u64) -> f32 {
        self.world
            .find_entity(entity_bits)
            .and_then(|e| self.world.ecs.get::<&Health>(e).ok().map(|h| h.current / h.max))
            .unwrap_or(-1.0)
    }

    pub fn entity_energy_pct(&self, entity_bits: u64) -> f32 {
        self.world
            .find_entity(entity_bits)
            .and_then(|e| self.world.ecs.get::<&Energy>(e).ok().map(|energy| energy.current / energy.max))
            .unwrap_or(-1.0)
    }

    /// Biome zones are static for the whole run — read once after load, not per frame, via
    /// these per-index getters (the zone count is tiny, so a bulk buffer would be overkill).
    pub fn biome_zone_count(&self) -> u32 {
        self.world.biome_map.zones.len() as u32
    }

    pub fn biome_zone_kind(&self, index: u32) -> u8 {
        self.world.biome_map.zones[index as usize].biome.as_u8()
    }

    pub fn biome_zone_x(&self, index: u32) -> f32 {
        self.world.biome_map.zones[index as usize].center.x
    }

    pub fn biome_zone_z(&self, index: u32) -> f32 {
        self.world.biome_map.zones[index as usize].center.z
    }

    pub fn biome_zone_radius(&self, index: u32) -> f32 {
        self.world.biome_map.zones[index as usize].radius
    }
}
