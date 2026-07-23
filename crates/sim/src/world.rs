use glam::Vec3;
use hecs::Entity;

use crate::biome::BiomeMap;
use crate::components::{Species, SpeciesTag, Transform};
use crate::export::ExportBuffers;
use crate::player_control;
use crate::rng::Rng;
use crate::spatial::SpatialGrid;
use crate::spawn;
use crate::systems;

pub struct WorldConfig {
    pub half_extent: f32,
    pub grass_patches: u32,
    pub alpacas: u32,
    pub deer: u32,
    pub wolves: u32,
    pub foxes: u32,
    pub seed: u64,
}

impl Default for WorldConfig {
    fn default() -> Self {
        Self {
            half_extent: 50.0,
            grass_patches: 500,
            alpacas: 30,
            deer: 10,
            wolves: 3,
            foxes: 1,
            seed: 1,
        }
    }
}

pub struct World {
    pub ecs: hecs::World,
    grid: SpatialGrid,
    rng: Rng,
    pub biome_map: BiomeMap,
    pub export: ExportBuffers,
    pub half_extent: f32,
    pub time_scale: f32,
    pub paused: bool,
    possessed: Option<Entity>,
    possession_ended: bool,
}

impl World {
    pub fn new(config: WorldConfig) -> Self {
        let mut ecs = hecs::World::new();
        let mut rng = Rng::new(config.seed);
        let biome_map = BiomeMap::generate(&mut rng, config.half_extent);

        for _ in 0..config.grass_patches {
            let pos = random_position(&mut rng, config.half_extent);
            spawn::spawn_plant_patch(&mut ecs, pos, &mut rng, &biome_map);
        }
        for _ in 0..config.alpacas {
            let pos = random_position(&mut rng, config.half_extent);
            spawn::spawn_adult(&mut ecs, Species::Alpaca, pos, &mut rng);
        }
        for _ in 0..config.deer {
            let pos = random_position(&mut rng, config.half_extent);
            spawn::spawn_adult(&mut ecs, Species::Deer, pos, &mut rng);
        }
        for _ in 0..config.wolves {
            let pos = random_position(&mut rng, config.half_extent);
            spawn::spawn_adult(&mut ecs, Species::Wolf, pos, &mut rng);
        }
        for _ in 0..config.foxes {
            let pos = random_position(&mut rng, config.half_extent);
            spawn::spawn_adult(&mut ecs, Species::Fox, pos, &mut rng);
        }

        let mut world = Self {
            ecs,
            grid: SpatialGrid::new(5.0),
            rng,
            biome_map,
            export: ExportBuffers::new(),
            half_extent: config.half_extent,
            time_scale: 1.0,
            paused: false,
            possessed: None,
            possession_ended: false,
        };
        world.rebuild_grid();
        world.export.sync(&world.ecs);
        world
    }

    fn rebuild_grid(&mut self) {
        self.grid.clear();
        for (entity, transform) in self.ecs.query::<&Transform>().iter() {
            self.grid.insert(entity, transform.position);
        }
    }

    /// Advances the simulation by `real_dt` seconds, scaled by `time_scale`. A single step is
    /// clamped so a slow frame (or a high time-scale) can't fling entities through the bounds
    /// or skip several seconds of hunger drain in one jump.
    pub fn tick(&mut self, real_dt: f32) {
        self.possession_ended = false;
        if self.paused {
            self.export.sync(&self.ecs);
            return;
        }
        let dt = (real_dt * self.time_scale).min(0.25);

        self.rebuild_grid();

        systems::plant_growth::run(&mut self.ecs, dt);
        systems::forage::run(&mut self.ecs, &self.grid, &self.biome_map, dt);
        systems::hunt::run(&mut self.ecs, &self.grid, &self.biome_map, &mut self.rng, dt);
        systems::movement::run(
            &mut self.ecs,
            &self.grid,
            &self.biome_map,
            &mut self.rng,
            dt,
            self.half_extent,
        );
        if let Some(possessed) = self.possessed {
            player_control::process_action(&mut self.ecs, &self.grid, &mut self.rng, possessed);
        }
        systems::hunger::run(&mut self.ecs, dt);
        systems::reproduction::run(&mut self.ecs, &mut self.rng, dt);
        let dead = systems::death::run(&mut self.ecs, &mut self.rng, dt);

        if let Some(possessed) = self.possessed {
            if dead.contains(&possessed) {
                self.possessed = None;
                self.possession_ended = true;
            }
        }

        self.export.sync(&self.ecs);
    }

    pub fn possess(&mut self, entity: Entity) -> bool {
        if !player_control::is_possessable(&self.ecs, entity) {
            return false;
        }
        if let Some(previous) = self.possessed {
            player_control::release(&mut self.ecs, previous);
        }
        if player_control::possess(&mut self.ecs, entity) {
            self.possessed = Some(entity);
            true
        } else {
            false
        }
    }

    pub fn release_possession(&mut self) {
        if let Some(entity) = self.possessed.take() {
            player_control::release(&mut self.ecs, entity);
        }
    }

    pub fn set_player_input(&mut self, entity: Entity, move_dir: Vec3, action_requested: bool) {
        if self.possessed == Some(entity) {
            player_control::set_input(&mut self.ecs, entity, move_dir, action_requested);
        }
    }

    pub fn possessed_entity(&self) -> Option<Entity> {
        self.possessed
    }

    pub fn possession_just_ended(&self) -> bool {
        self.possession_ended
    }

    pub fn find_entity(&self, bits: u64) -> Option<Entity> {
        Entity::from_bits(bits).filter(|e| self.ecs.contains(*e))
    }

    pub fn entity_stats(&self, entity: Entity) -> Option<EntityStats> {
        let tag = self.ecs.get::<&SpeciesTag>(entity).ok()?;
        let species = tag.0;
        drop(tag);
        let health_pct = self
            .ecs
            .get::<&crate::components::Health>(entity)
            .ok()
            .map(|h| h.current / h.max);
        let energy_pct = self
            .ecs
            .get::<&crate::components::Energy>(entity)
            .ok()
            .map(|e| e.current / e.max);
        Some(EntityStats {
            species,
            health_pct: health_pct.unwrap_or(1.0),
            energy_pct: energy_pct.unwrap_or(1.0),
        })
    }

    pub fn spawn_species(&mut self, species: Species, position: Vec3) -> Entity {
        spawn::spawn_adult(&mut self.ecs, species, position, &mut self.rng)
    }

    pub fn despawn(&mut self, entity: Entity) {
        let _ = self.ecs.despawn(entity);
        if self.possessed == Some(entity) {
            self.possessed = None;
        }
    }

    pub fn population_count(&self, species: Species) -> u32 {
        self.ecs
            .query::<&SpeciesTag>()
            .iter()
            .filter(|(_, tag)| tag.0 == species)
            .count() as u32
    }
}

pub struct EntityStats {
    pub species: Species,
    pub health_pct: f32,
    pub energy_pct: f32,
}

fn random_position(rng: &mut Rng, half_extent: f32) -> Vec3 {
    Vec3::new(
        rng.range_f32(-half_extent, half_extent),
        0.0,
        rng.range_f32(-half_extent, half_extent),
    )
}
