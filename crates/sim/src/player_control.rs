use glam::Vec3;
use hecs::Entity;

use crate::components::{Carnivore, Diet, Herbivore, PlantGrowth, PlayerControlled, PlayerInput, SpeciesTag, Transform};
use crate::rng::Rng;
use crate::spatial::SpatialGrid;
use crate::species_data;
use crate::systems::{forage, hunt};

/// Attaches player control to `entity`. The entity keeps all its normal components (energy
/// drain, visibility to predators/prey) — possession only swaps who decides its movement.
pub fn possess(world: &mut hecs::World, entity: Entity) -> bool {
    if world.get::<&Transform>(entity).is_err() {
        return false;
    }
    let _ = world.insert_one(entity, PlayerControlled);
    let _ = world.insert_one(entity, PlayerInput::default());
    true
}

pub fn release(world: &mut hecs::World, entity: Entity) {
    let _ = world.remove_one::<PlayerControlled>(entity);
    let _ = world.remove_one::<PlayerInput>(entity);
}

pub fn set_input(world: &mut hecs::World, entity: Entity, move_dir: Vec3, action_requested: bool) {
    if let Ok(mut input) = world.get::<&mut PlayerInput>(entity) {
        input.move_dir = move_dir;
        input.action_requested = action_requested;
    }
}

/// Resolves the possessed entity's manual eat/attack action, reusing the same consumption/kill
/// logic the AI foraging and hunting systems use — only the decision to act comes from input.
pub fn process_action(world: &mut hecs::World, grid: &SpatialGrid, rng: &mut Rng, entity: Entity) {
    let requested = world
        .get::<&PlayerInput>(entity)
        .map(|i| i.action_requested)
        .unwrap_or(false);
    if !requested {
        return;
    }
    if let Ok(mut input) = world.get::<&mut PlayerInput>(entity) {
        input.action_requested = false;
    }

    let (species, position) = match (
        world.get::<&SpeciesTag>(entity).map(|t| t.0),
        world.get::<&Transform>(entity).map(|t| t.position),
    ) {
        (Ok(s), Ok(p)) => (s, p),
        _ => return,
    };
    let def = species_data::definition(species);

    match def.diet {
        Diet::Herbivore => {
            let target = grid.nearest_within(position, def.catch_radius, |candidate| {
                world.get::<&PlantGrowth>(candidate).is_ok()
            });
            if let Some((patch, _)) = target {
                forage::consume_patch(world, patch, entity, def.eat_efficiency);
            }
        }
        Diet::Carnivore => {
            let prey_species = species_data::prey_of(species);
            let target = grid.nearest_within(position, def.catch_radius, |candidate| {
                world
                    .get::<&SpeciesTag>(candidate)
                    .map_or(false, |tag| prey_species.contains(&tag.0))
            });
            if let Some((prey, _)) = target {
                hunt::attempt_kill(world, rng, entity, prey, def);
            }
        }
        Diet::Producer => {}
    }
}

/// Bypasses the AI decision systems for a possessed entity so `forage`/`hunt` don't fight the
/// player for control of its `AIState`/target components. Keeps forage/hunt "without PlayerControlled".
pub fn is_player_controlled(world: &hecs::World, entity: Entity) -> bool {
    world.get::<&PlayerControlled>(entity).is_ok()
}

/// Convenience marker check used by callers that need to know whether an entity can be
/// possessed at all (must be a mobile animal, not a static plant patch).
pub fn is_possessable(world: &hecs::World, entity: Entity) -> bool {
    world.get::<&Herbivore>(entity).is_ok() || world.get::<&Carnivore>(entity).is_ok()
}
