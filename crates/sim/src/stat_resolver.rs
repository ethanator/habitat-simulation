use crate::components::{GeneticModifiers, Species};
use crate::species_data::{self, SpeciesDefinition};

/// Effective stats after applying genetic/seasonal/disease modifiers on top of the species
/// baseline. MVP modifiers are all no-ops (1.0), but every system reads stats through this
/// resolver rather than `species_data::definition()` directly, so later phases (genetics,
/// seasons, disease) can intercept these values without changing system logic.
pub struct EffectiveStats {
    pub move_speed_wander: f32,
    pub move_speed_urgent: f32,
    pub vision_range: f32,
    pub energy_drain_per_second: f32,
}

pub fn resolve(species: Species, genetics: Option<&GeneticModifiers>) -> EffectiveStats {
    let def: &SpeciesDefinition = species_data::definition(species);
    let g = genetics.copied().unwrap_or_default();

    let base_drain_per_second = if def.starve_seconds.is_finite() {
        def.max_energy / def.starve_seconds
    } else {
        0.0
    };

    EffectiveStats {
        move_speed_wander: def.move_speed_wander * g.speed_modifier,
        move_speed_urgent: def.move_speed_urgent * g.speed_modifier,
        vision_range: def.vision_range * g.vision_modifier,
        energy_drain_per_second: base_drain_per_second / g.energy_efficiency_modifier.max(0.01),
    }
}

/// Global environment multiplier applied to plant regrowth rate. Constant at 1.0 in the MVP;
/// Phase 3 seasons will drive this from a WorldClock instead.
pub fn environment_growth_multiplier() -> f32 {
    1.0
}
