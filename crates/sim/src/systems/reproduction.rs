use glam::Vec3;
use hecs::Entity;

use crate::components::{Age, Energy, LifeStage, Reproduction, ReproState, SpeciesTag, Transform};
use crate::rng::Rng;
use crate::spawn;
use crate::species_data::{self, SpeciesDefinition};

struct Eligible {
    entity: Entity,
    species: crate::components::Species,
    position: Vec3,
}

struct FinishedGestation {
    parent: Entity,
    mate: Option<Entity>,
    species: crate::components::Species,
    position: Vec3,
}

pub fn run(world: &mut hecs::World, rng: &mut Rng, dt: f32) {
    let finished = advance_timers_and_gestation(world, dt);
    for f in finished {
        let def = species_data::definition(f.species);
        finish_gestation(world, rng, f.parent, f.mate, f.species, f.position, def);
    }
    pair_new_mates(world);
}

fn advance_timers_and_gestation(world: &mut hecs::World, dt: f32) -> Vec<FinishedGestation> {
    let mut finished = Vec::new();
    for (entity, (repro, tag, transform)) in
        world.query::<(&mut Reproduction, &SpeciesTag, &Transform)>().iter()
    {
        match repro.state {
            ReproState::Gestating => {
                repro.gestation_remaining -= dt;
                if repro.gestation_remaining <= 0.0 {
                    finished.push(FinishedGestation {
                        parent: entity,
                        mate: repro.mate,
                        species: tag.0,
                        position: transform.position,
                    });
                }
            }
            ReproState::Cooldown => {
                repro.cooldown_remaining -= dt;
                if repro.cooldown_remaining <= 0.0 {
                    repro.state = ReproState::Ineligible;
                }
            }
            _ => {}
        }
    }
    finished
}

fn finish_gestation(
    world: &mut hecs::World,
    rng: &mut Rng,
    parent: Entity,
    mate: Option<Entity>,
    species: crate::components::Species,
    position: Vec3,
    def: &SpeciesDefinition,
) {
    let current_population = world
        .query::<&SpeciesTag>()
        .iter()
        .filter(|(_, tag)| tag.0 == species)
        .count() as u32;
    let room = def.soft_population_cap.saturating_sub(current_population);
    let litter = if room == 0 {
        0
    } else {
        rng.range_u32(def.litter_size_min, def.litter_size_max).min(room)
    };

    for _ in 0..litter {
        let offset = Vec3::new(rng.range_f32(-6.0, 6.0), 0.0, rng.range_f32(-6.0, 6.0));
        spawn::spawn_animal(world, species, position + offset, rng);
    }

    for entity in [Some(parent), mate].into_iter().flatten() {
        if let Ok(mut repro) = world.get::<&mut Reproduction>(entity) {
            repro.state = ReproState::Cooldown;
            repro.cooldown_remaining = def.reproduction_cooldown_seconds;
            repro.mate = None;
            repro.gestation_remaining = 0.0;
        }
        if let Ok(mut energy) = world.get::<&mut Energy>(entity) {
            energy.current =
                (energy.current - def.reproduction_energy_cost_pct * def.max_energy).max(1.0);
        }
    }
}

/// Greedy nearest-neighbor pairing within each species' mating radius. Population sizes stay
/// small (tens, capped by `soft_population_cap`), so O(n^2) per tick is not a concern for MVP.
fn pair_new_mates(world: &mut hecs::World) {
    let candidates: Vec<Eligible> = world
        .query::<(&Reproduction, &SpeciesTag, &Transform, &Energy, &Age)>()
        .iter()
        .filter(|(_, (repro, tag, _, energy, age))| {
            let def = species_data::definition(tag.0);
            repro.mate.is_none()
                && matches!(repro.state, ReproState::Ineligible | ReproState::Eligible)
                && repro.cooldown_remaining <= 0.0
                && age.stage != LifeStage::Juvenile
                && energy.current / energy.max >= def.reproduction_energy_threshold_pct
        })
        .map(|(entity, (_, tag, transform, _, _))| Eligible {
            entity,
            species: tag.0,
            position: transform.position,
        })
        .collect();

    let mut paired: std::collections::HashSet<Entity> = std::collections::HashSet::new();

    for i in 0..candidates.len() {
        let a = &candidates[i];
        if paired.contains(&a.entity) {
            continue;
        }
        let def = species_data::definition(a.species);
        let mut best: Option<(usize, f32)> = None;
        for j in (i + 1)..candidates.len() {
            let b = &candidates[j];
            if paired.contains(&b.entity) || b.species != a.species {
                continue;
            }
            let dist = a.position.distance(b.position);
            if dist <= def.mating_radius && best.map_or(true, |(_, d)| dist < d) {
                best = Some((j, dist));
            }
        }
        if let Some((j, _)) = best {
            let b = &candidates[j];
            paired.insert(a.entity);
            paired.insert(b.entity);
            if let Ok(mut repro) = world.get::<&mut Reproduction>(a.entity) {
                repro.state = ReproState::Gestating;
                repro.gestation_remaining = def.gestation_seconds;
                repro.mate = Some(b.entity);
            }
            if let Ok(mut repro) = world.get::<&mut Reproduction>(b.entity) {
                repro.state = ReproState::Gestating;
                repro.gestation_remaining = def.gestation_seconds;
                repro.mate = Some(a.entity);
            }
        }
    }
}
