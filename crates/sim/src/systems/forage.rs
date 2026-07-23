use glam::Vec3;
use hecs::Entity;

use crate::biome::BiomeMap;
use crate::components::{AIState, AIStateKind, Energy, Herbivore, PlantGrowth, PlayerControlled, SpeciesTag, Transform};
use crate::spatial::SpatialGrid;
use crate::species_data;

const MIN_EDIBLE_GROWTH: f32 = 0.2;
const BITE_FRACTION: f32 = 0.3;

struct Candidate {
    entity: Entity,
    position: Vec3,
    energy_pct: f32,
    state: AIStateKind,
    forage_target: Option<Entity>,
}

pub fn run(world: &mut hecs::World, grid: &SpatialGrid, biome_map: &BiomeMap, dt: f32) {
    let candidates: Vec<Candidate> = world
        .query::<(&Transform, &Energy, &AIState, &Herbivore)>()
        .without::<&PlayerControlled>()
        .iter()
        .map(|(entity, (transform, energy, ai, herb))| Candidate {
            entity,
            position: transform.position,
            energy_pct: energy.current / energy.max,
            state: ai.state,
            forage_target: herb.forage_target,
        })
        .collect();

    for c in candidates {
        let def = {
            let species = world.get::<&SpeciesTag>(c.entity).ok().map(|s| s.0);
            match species {
                Some(s) => species_data::definition(s),
                None => continue,
            }
        };

        match c.state {
            AIStateKind::Eat => {
                let done = {
                    if let Ok(mut ai) = world.get::<&mut AIState>(c.entity) {
                        ai.timer -= dt;
                        ai.timer <= 0.0
                    } else {
                        false
                    }
                };
                if done {
                    if let Some(target) = c.forage_target {
                        consume_patch(world, target, c.entity, def.eat_efficiency);
                    }
                    if let Ok(mut ai) = world.get::<&mut AIState>(c.entity) {
                        ai.state = AIStateKind::Wander;
                    }
                    if let Ok(mut herb) = world.get::<&mut Herbivore>(c.entity) {
                        herb.forage_target = None;
                    }
                }
            }
            AIStateKind::Forage => {
                let Some(target) = c.forage_target else {
                    if let Ok(mut ai) = world.get::<&mut AIState>(c.entity) {
                        ai.state = AIStateKind::Wander;
                    }
                    continue;
                };
                let still_valid = world.get::<&PlantGrowth>(target).is_ok();
                if !still_valid {
                    if let Ok(mut herb) = world.get::<&mut Herbivore>(c.entity) {
                        herb.forage_target = None;
                    }
                    if let Ok(mut ai) = world.get::<&mut AIState>(c.entity) {
                        ai.state = AIStateKind::Wander;
                    }
                    continue;
                }
                if let Some(target_pos) = grid.position_of(target) {
                    if c.position.distance(target_pos) <= def.catch_radius {
                        if let Ok(mut ai) = world.get::<&mut AIState>(c.entity) {
                            ai.state = AIStateKind::Eat;
                            ai.timer = def.eat_duration_seconds;
                        }
                    }
                }
            }
            AIStateKind::Wander | AIStateKind::Idle => {
                if c.forage_target.is_some() || c.energy_pct >= def.forage_trigger_pct {
                    continue;
                }
                let vision_range = def.vision_range * biome_map.biome_at(c.position).vision_multiplier();
                let found = grid.nearest_within(c.position, vision_range, |candidate| {
                    world
                        .get::<&PlantGrowth>(candidate)
                        .map_or(false, |g| g.growth_stage > MIN_EDIBLE_GROWTH)
                });
                if let Some((target, _)) = found {
                    if let Ok(mut herb) = world.get::<&mut Herbivore>(c.entity) {
                        herb.forage_target = Some(target);
                    }
                    if let Ok(mut ai) = world.get::<&mut AIState>(c.entity) {
                        ai.state = AIStateKind::Forage;
                    }
                }
            }
            _ => {}
        }
    }
}

/// Consumes one bite of `patch` and grants the eater energy proportional to it. Shared by the
/// AI foraging state machine above and the player's manual "eat" action in `player_control`.
pub fn consume_patch(world: &mut hecs::World, patch: Entity, eater: Entity, eat_efficiency: f32) -> bool {
    let consumed = world.get::<&mut PlantGrowth>(patch).ok().map(|mut p| {
        let bite = p.growth_stage.min(BITE_FRACTION);
        p.growth_stage -= bite;
        (bite, p.biomass_value)
    });
    match consumed {
        Some((bite, biomass_value)) if bite > 0.0 => {
            if let Ok(mut energy) = world.get::<&mut Energy>(eater) {
                let gain = bite * biomass_value * eat_efficiency;
                energy.current = (energy.current + gain).min(energy.max);
            }
            true
        }
        _ => false,
    }
}
