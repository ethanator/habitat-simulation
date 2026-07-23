use glam::Vec3;
use hecs::Entity;

use crate::biome::BiomeMap;
use crate::components::{
    AIState, Age, Carnivore, Diet, Energy, GeneticModifiers, Health, Herbivore, LifeStage,
    Perception, PlantGrowth, Reproduction, Species, SpeciesTag, Transform,
};
use crate::rng::Rng;
use crate::species_data;

pub fn spawn_animal(world: &mut hecs::World, species: Species, position: Vec3, rng: &mut Rng) -> Entity {
    let def = species_data::definition(species);
    let base = (
        Transform {
            position,
            heading: rng.range_f32(0.0, std::f32::consts::TAU),
        },
        SpeciesTag(species),
        Health {
            current: def.max_health,
            max: def.max_health,
        },
        Age {
            seconds: 0.0,
            stage: LifeStage::Juvenile,
        },
        Energy {
            current: def.max_energy * 0.5,
            max: def.max_energy,
        },
        Reproduction::default(),
        AIState::default(),
        Perception {
            vision_range: def.vision_range,
        },
        GeneticModifiers::default(),
    );

    let entity = world.spawn(base);
    match def.diet {
        Diet::Herbivore => {
            let _ = world.insert_one(entity, Herbivore::default());
        }
        Diet::Carnivore => {
            let _ = world.insert_one(entity, Carnivore::default());
        }
        Diet::Producer => {}
    }
    entity
}

/// Used only to seed the initial population. Ages are randomized across the adult range
/// (rather than all starting at the same just-turned-adult age) so the founder cohort doesn't
/// share one synchronized old-age expiry date later on.
pub fn spawn_adult(world: &mut hecs::World, species: Species, position: Vec3, rng: &mut Rng) -> Entity {
    let entity = spawn_animal(world, species, position, rng);
    let def = species_data::definition(species);
    if let Ok(mut age) = world.get::<&mut Age>(entity) {
        // Jitter within early adulthood only — spreading this across the full adult..elder
        // range would start a chunk of founders already at the elder threshold, triggering
        // the old-age hazard almost immediately instead of desynchronizing it.
        age.seconds = def.adult_age_seconds + rng.range_f32(1.0, 60.0);
        age.stage = LifeStage::Adult;
    }
    if let Ok(mut energy) = world.get::<&mut Energy>(entity) {
        energy.current = energy.max * 0.85;
    }
    entity
}

pub fn spawn_plant_patch(
    world: &mut hecs::World,
    position: Vec3,
    rng: &mut Rng,
    biome_map: &BiomeMap,
) -> Entity {
    world.spawn((
        Transform {
            position,
            heading: 0.0,
        },
        SpeciesTag(Species::Grass),
        PlantGrowth {
            growth_stage: rng.range_f32(0.4, 1.0),
            growth_rate_per_second: 1.0 / 25.0,
            growth_multiplier: biome_map.biome_at(position).plant_growth_multiplier(),
            biomass_value: 40.0,
        },
    ))
}
