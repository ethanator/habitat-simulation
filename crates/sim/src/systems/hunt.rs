use glam::Vec3;
use hecs::Entity;

use crate::biome::BiomeMap;
use crate::components::{AIState, AIStateKind, Carnivore, Energy, Health, PlayerControlled, SpeciesTag, Transform};
use crate::rng::Rng;
use crate::spatial::SpatialGrid;
use crate::species_data;

const CATCH_ATTEMPT_INTERVAL_SECONDS: f32 = 1.0;

struct Candidate {
    entity: Entity,
    position: Vec3,
    energy_pct: f32,
    state: AIStateKind,
    hunt_target: Option<Entity>,
}

pub fn run(world: &mut hecs::World, grid: &SpatialGrid, biome_map: &BiomeMap, rng: &mut Rng, dt: f32) {
    let candidates: Vec<Candidate> = world
        .query::<(&Transform, &Energy, &AIState, &Carnivore, &SpeciesTag)>()
        .without::<&PlayerControlled>()
        .iter()
        .map(|(entity, (transform, energy, ai, carn, _))| Candidate {
            entity,
            position: transform.position,
            energy_pct: energy.current / energy.max,
            state: ai.state,
            hunt_target: carn.hunt_target,
        })
        .collect();

    for c in candidates {
        let species = match world.get::<&SpeciesTag>(c.entity) {
            Ok(tag) => tag.0,
            Err(_) => continue,
        };
        let def = species_data::definition(species);

        match c.state {
            AIStateKind::Hunt => {
                let Some(target) = c.hunt_target else {
                    reset_to_wander(world, c.entity);
                    continue;
                };
                let target_alive = world.get::<&Health>(target).is_ok();
                if !target_alive {
                    reset_to_wander(world, c.entity);
                    continue;
                }
                let Some(target_pos) = grid.position_of(target) else {
                    reset_to_wander(world, c.entity);
                    continue;
                };

                let timed_out = if let Ok(mut carn) = world.get::<&mut Carnivore>(c.entity) {
                    carn.chase_timer += dt;
                    carn.chase_timer > def.max_chase_seconds
                } else {
                    true
                };
                if timed_out {
                    reset_to_wander(world, c.entity);
                    continue;
                }

                if c.position.distance(target_pos) <= def.catch_radius {
                    let can_attempt = world
                        .get::<&mut Carnivore>(c.entity)
                        .map(|mut carn| {
                            carn.catch_attempt_cooldown -= dt;
                            carn.catch_attempt_cooldown <= 0.0
                        })
                        .unwrap_or(false);
                    if can_attempt {
                        if let Ok(mut carn) = world.get::<&mut Carnivore>(c.entity) {
                            carn.catch_attempt_cooldown = CATCH_ATTEMPT_INTERVAL_SECONDS;
                        }
                        if attempt_kill(world, rng, c.entity, target, def) {
                            reset_to_wander(world, c.entity);
                        }
                        // Failed attempt: keep chasing, next roll after the cooldown above.
                    }
                }
            }
            AIStateKind::Wander | AIStateKind::Idle => {
                if c.hunt_target.is_some() || c.energy_pct >= def.forage_trigger_pct {
                    continue;
                }
                let prey_species = species_data::prey_of(species);
                if prey_species.is_empty() {
                    continue;
                }
                let vision_range = def.vision_range * biome_map.biome_at(c.position).vision_multiplier();
                let found = grid.nearest_within(c.position, vision_range, |candidate| {
                    world
                        .get::<&SpeciesTag>(candidate)
                        .map_or(false, |tag| prey_species.contains(&tag.0))
                });
                if let Some((target, _)) = found {
                    if let Ok(mut carn) = world.get::<&mut Carnivore>(c.entity) {
                        carn.hunt_target = Some(target);
                        carn.chase_timer = 0.0;
                        carn.catch_attempt_cooldown = 0.0;
                    }
                    if let Ok(mut ai) = world.get::<&mut AIState>(c.entity) {
                        ai.state = AIStateKind::Hunt;
                    }
                }
            }
            _ => {}
        }
    }
}

/// Rolls hunt success chance and, if it lands, kills `target` and feeds `hunter`. Shared by the
/// AI hunt state machine above and the player's manual "attack" action in `player_control`.
pub fn attempt_kill(
    world: &mut hecs::World,
    rng: &mut Rng,
    hunter: Entity,
    target: Entity,
    def: &species_data::SpeciesDefinition,
) -> bool {
    if !rng.chance(def.hunt_success_chance) {
        return false;
    }
    if let Ok(mut health) = world.get::<&mut Health>(target) {
        health.current = 0.0;
    }
    if let Ok(mut energy) = world.get::<&mut Energy>(hunter) {
        energy.current =
            (energy.current + def.energy_gain_per_meal_pct * def.max_energy).min(def.max_energy);
    }
    true
}

fn reset_to_wander(world: &mut hecs::World, entity: Entity) {
    if let Ok(mut ai) = world.get::<&mut AIState>(entity) {
        ai.state = AIStateKind::Wander;
    }
    if let Ok(mut carn) = world.get::<&mut Carnivore>(entity) {
        carn.hunt_target = None;
        carn.chase_timer = 0.0;
        carn.catch_attempt_cooldown = 0.0;
    }
}
