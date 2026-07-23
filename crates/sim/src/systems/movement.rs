use glam::Vec3;
use hecs::Entity;

use crate::biome::BiomeMap;
use crate::components::{
    AIState, AIStateKind, Carnivore, Herbivore, PlayerControlled, PlayerInput, SpeciesTag,
    Transform,
};
use crate::rng::Rng;
use crate::spatial::SpatialGrid;
use crate::species_data;

const WANDER_RADIUS: f32 = 22.0;
const WANDER_REPICK_SECONDS: f32 = 3.0;
const FLEE_SAFETY_MULTIPLIER: f32 = 1.3;
const ARRIVAL_EPSILON: f32 = 0.3;

pub fn run(
    world: &mut hecs::World,
    grid: &SpatialGrid,
    biome_map: &BiomeMap,
    rng: &mut Rng,
    dt: f32,
    half_extent: f32,
) {
    run_flee(world, grid, biome_map, dt, half_extent);
    run_directed(world, grid, biome_map, rng, dt, half_extent);
    run_player(world, biome_map, dt, half_extent);
}

fn clamp_bounds(pos: Vec3, half_extent: f32) -> Vec3 {
    Vec3::new(
        pos.x.clamp(-half_extent, half_extent),
        0.0,
        pos.z.clamp(-half_extent, half_extent),
    )
}

fn face_towards(transform: &mut Transform, delta: Vec3) {
    if delta.length_squared() > 1e-6 {
        transform.heading = delta.z.atan2(delta.x);
    }
}

/// Prey flee from the nearest predator whenever one is within vision range, overriding
/// whatever else they were doing (foraging, wandering) — predator proximity is always urgent.
fn run_flee(world: &mut hecs::World, grid: &SpatialGrid, biome_map: &BiomeMap, dt: f32, half_extent: f32) {
    struct P {
        entity: Entity,
        position: Vec3,
        species: crate::components::Species,
        currently_fleeing: bool,
    }
    let prey: Vec<P> = world
        .query::<(&Transform, &SpeciesTag, &AIState)>()
        .without::<&PlayerControlled>()
        .iter()
        .filter(|(_, (_, tag, _))| !species_data::predators_of(tag.0).is_empty())
        .map(|(entity, (t, tag, ai))| P {
            entity,
            position: t.position,
            species: tag.0,
            currently_fleeing: ai.state == AIStateKind::Flee,
        })
        .collect();

    for p in prey {
        let def = species_data::definition(p.species);
        let predators = species_data::predators_of(p.species);
        let biome = biome_map.biome_at(p.position);
        let vision_range = def.vision_range * biome.vision_multiplier();
        let search_radius = if p.currently_fleeing {
            vision_range * FLEE_SAFETY_MULTIPLIER
        } else {
            vision_range
        };
        let nearest = grid.nearest_within(p.position, search_radius, |candidate| {
            world
                .get::<&SpeciesTag>(candidate)
                .map_or(false, |tag| predators.contains(&tag.0))
        });

        match nearest {
            Some((_, dist)) if dist <= vision_range || p.currently_fleeing => {
                let predator_pos = nearest.and_then(|(e, _)| grid.position_of(e));
                if let Some(predator_pos) = predator_pos {
                    let away = (p.position - predator_pos).normalize_or_zero();
                    let speed = def.move_speed_urgent * biome.move_speed_multiplier();
                    let new_pos = clamp_bounds(p.position + away * speed * dt, half_extent);
                    if let Ok(mut t) = world.get::<&mut Transform>(p.entity) {
                        face_towards(&mut t, away);
                        t.position = new_pos;
                    }
                    if let Ok(mut ai) = world.get::<&mut AIState>(p.entity) {
                        ai.state = AIStateKind::Flee;
                    }
                }
            }
            _ => {
                if p.currently_fleeing {
                    if let Ok(mut ai) = world.get::<&mut AIState>(p.entity) {
                        ai.state = AIStateKind::Wander;
                    }
                }
            }
        }
    }
}

fn run_directed(
    world: &mut hecs::World,
    grid: &SpatialGrid,
    biome_map: &BiomeMap,
    rng: &mut Rng,
    dt: f32,
    half_extent: f32,
) {
    struct M {
        entity: Entity,
        position: Vec3,
        species: crate::components::Species,
        state: AIStateKind,
        timer: f32,
        wander_target: Vec3,
        forage_target: Option<Entity>,
        hunt_target: Option<Entity>,
    }
    let movers: Vec<M> = world
        .query::<(&Transform, &SpeciesTag, &AIState)>()
        .without::<&PlayerControlled>()
        .iter()
        .filter(|(_, (_, _, ai))| ai.state != AIStateKind::Flee && ai.state != AIStateKind::Eat)
        .map(|(entity, (t, tag, ai))| M {
            entity,
            position: t.position,
            species: tag.0,
            state: ai.state,
            timer: ai.timer,
            wander_target: ai.wander_target,
            forage_target: world.get::<&Herbivore>(entity).ok().and_then(|h| h.forage_target),
            hunt_target: world.get::<&Carnivore>(entity).ok().and_then(|c| c.hunt_target),
        })
        .collect();

    for m in movers {
        let def = species_data::definition(m.species);
        if def.move_speed_wander <= 0.0 && def.move_speed_urgent <= 0.0 {
            continue; // stationary species (plants)
        }

        let target_pos = match m.state {
            AIStateKind::Forage => m.forage_target.and_then(|e| grid.position_of(e)),
            AIStateKind::Hunt => m.hunt_target.and_then(|e| grid.position_of(e)),
            _ => None,
        };
        let base_speed = if m.state == AIStateKind::Hunt {
            def.move_speed_urgent
        } else {
            def.move_speed_wander
        };
        let speed = base_speed * biome_map.biome_at(m.position).move_speed_multiplier();

        let (dest, new_timer, new_wander_target) = match m.state {
            AIStateKind::Forage | AIStateKind::Hunt => {
                (target_pos.unwrap_or(m.position), m.timer, m.wander_target)
            }
            _ => {
                let mut timer = m.timer - dt;
                let mut wt = m.wander_target;
                if timer <= 0.0 || m.position.distance(wt) < ARRIVAL_EPSILON {
                    let angle = rng.range_f32(0.0, std::f32::consts::TAU);
                    let radius = rng.range_f32(1.0, WANDER_RADIUS);
                    wt = clamp_bounds(
                        m.position + Vec3::new(angle.cos(), 0.0, angle.sin()) * radius,
                        half_extent,
                    );
                    timer = WANDER_REPICK_SECONDS;
                }
                (wt, timer, wt)
            }
        };

        let delta = dest - m.position;
        let step = if delta.length_squared() > 1e-6 {
            delta.normalize() * speed * dt
        } else {
            Vec3::ZERO
        };
        let new_pos = clamp_bounds(m.position + step, half_extent);

        if let Ok(mut t) = world.get::<&mut Transform>(m.entity) {
            face_towards(&mut t, step);
            t.position = new_pos;
        }
        if !matches!(m.state, AIStateKind::Forage | AIStateKind::Hunt) {
            if let Ok(mut ai) = world.get::<&mut AIState>(m.entity) {
                ai.timer = new_timer;
                ai.wander_target = new_wander_target;
            }
        }
    }
}

fn run_player(world: &mut hecs::World, biome_map: &BiomeMap, dt: f32, half_extent: f32) {
    struct Pl {
        entity: Entity,
        position: Vec3,
        species: crate::components::Species,
        move_dir: Vec3,
    }
    let players: Vec<Pl> = world
        .query::<(&Transform, &SpeciesTag, &PlayerInput, &PlayerControlled)>()
        .iter()
        .map(|(entity, (t, tag, input, _))| Pl {
            entity,
            position: t.position,
            species: tag.0,
            move_dir: input.move_dir,
        })
        .collect();

    for p in players {
        let def = species_data::definition(p.species);
        let dir = p.move_dir.normalize_or_zero();
        let speed = def.move_speed_urgent * biome_map.biome_at(p.position).move_speed_multiplier();
        let new_pos = clamp_bounds(p.position + dir * speed * dt, half_extent);
        if let Ok(mut t) = world.get::<&mut Transform>(p.entity) {
            face_towards(&mut t, dir);
            t.position = new_pos;
        }
    }
}
