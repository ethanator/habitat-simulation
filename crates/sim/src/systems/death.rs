use hecs::Entity;

use crate::components::{Age, Energy, Health, SpeciesTag};
use crate::rng::Rng;
use crate::species_data;

/// Single system, multiple trigger checks (starvation / old age / predation) — so a future
/// cause (disease) is just one more check here, not new despawn infrastructure.
pub fn run(world: &mut hecs::World, rng: &mut Rng, dt: f32) -> Vec<Entity> {
    let mut dead = Vec::new();
    for (entity, (health, energy, age, tag)) in
        world.query::<(&Health, &Energy, &Age, &SpeciesTag)>().iter()
    {
        let def = species_data::definition(tag.0);
        let starved = energy.current <= 0.0;
        let predated = health.current <= 0.0;

        // Ramp old-age death probability from `elder_age_seconds` up to a near-certainty by
        // `max_lifespan_seconds`, rather than a hard cutoff — a whole founder cohort spawned
        // at the same age would otherwise all expire on the exact same tick.
        let old_age = if age.seconds >= def.max_lifespan_seconds {
            true
        } else if age.seconds > def.elder_age_seconds && def.max_lifespan_seconds > def.elder_age_seconds {
            let window = def.max_lifespan_seconds - def.elder_age_seconds;
            let progress = (age.seconds - def.elder_age_seconds) / window;
            // Peak hazard is chosen so integrating this ramp across the whole elder window
            // gives ~50% cumulative death odds by `max_lifespan_seconds` — the rest are caught
            // by the hard cutoff above. A tick-rate-independent hazard*dt roll (not a fixed
            // per-tick constant) keeps this from compounding into near-certain death within
            // the first minute of entering the elder stage.
            let peak_hazard_per_second = 1.5 / window;
            let hazard_per_second = progress.clamp(0.0, 1.0) * peak_hazard_per_second;
            rng.chance(hazard_per_second * dt)
        } else {
            false
        };

        if starved || old_age || predated {
            dead.push(entity);
        }
    }

    for &entity in &dead {
        let _ = world.despawn(entity);
    }

    dead
}
