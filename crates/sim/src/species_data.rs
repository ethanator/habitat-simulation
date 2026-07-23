use crate::components::{Diet, Species};

#[derive(Clone, Copy, Debug)]
pub struct SpeciesDefinition {
    pub species: Species,
    pub diet: Diet,

    pub max_health: f32,
    pub max_energy: f32,
    /// Full-to-empty starve time (seconds) is the tuning knob; this is derived at lookup time.
    pub starve_seconds: f32,

    pub move_speed_wander: f32,
    pub move_speed_urgent: f32,
    pub vision_range: f32,
    pub catch_radius: f32,

    pub adult_age_seconds: f32,
    pub elder_age_seconds: f32,
    pub max_lifespan_seconds: f32,

    pub reproduction_energy_threshold_pct: f32,
    pub reproduction_energy_cost_pct: f32,
    pub reproduction_cooldown_seconds: f32,
    pub gestation_seconds: f32,
    pub mating_radius: f32,
    pub litter_size_min: u32,
    pub litter_size_max: u32,

    pub forage_trigger_pct: f32,
    pub eat_duration_seconds: f32,
    pub eat_efficiency: f32,

    pub max_chase_seconds: f32,
    pub hunt_success_chance: f32,
    pub energy_gain_per_meal_pct: f32,

    pub soft_population_cap: u32,
}

pub fn definition(species: Species) -> &'static SpeciesDefinition {
    match species {
        Species::Grass => &GRASS,
        Species::Alpaca => &ALPACA,
        Species::Deer => &DEER,
        Species::Wolf => &WOLF,
        Species::Fox => &FOX,
    }
}

/// Predators this species should flee from.
pub fn predators_of(species: Species) -> &'static [Species] {
    match species {
        Species::Grass => &[],
        Species::Alpaca => &[Species::Wolf, Species::Fox],
        Species::Deer => &[Species::Wolf],
        Species::Wolf => &[],
        Species::Fox => &[],
    }
}

/// Prey this species hunts (empty for non-carnivores).
pub fn prey_of(species: Species) -> &'static [Species] {
    match species {
        Species::Wolf => &[Species::Alpaca, Species::Deer],
        Species::Fox => &[Species::Alpaca],
        _ => &[],
    }
}

pub const GRASS: SpeciesDefinition = SpeciesDefinition {
    species: Species::Grass,
    diet: Diet::Producer,
    max_health: 1.0,
    max_energy: 1.0,
    starve_seconds: f32::INFINITY,
    move_speed_wander: 0.0,
    move_speed_urgent: 0.0,
    vision_range: 0.0,
    catch_radius: 1.5,
    adult_age_seconds: 0.0,
    elder_age_seconds: 0.0,
    max_lifespan_seconds: f32::INFINITY,
    reproduction_energy_threshold_pct: 0.0,
    reproduction_energy_cost_pct: 0.0,
    reproduction_cooldown_seconds: 0.0,
    gestation_seconds: 0.0,
    mating_radius: 0.0,
    litter_size_min: 0,
    litter_size_max: 0,
    forage_trigger_pct: 0.0,
    eat_duration_seconds: 0.0,
    eat_efficiency: 0.0,
    max_chase_seconds: 0.0,
    hunt_success_chance: 0.0,
    energy_gain_per_meal_pct: 0.0,
    soft_population_cap: 0,
};

pub const ALPACA: SpeciesDefinition = SpeciesDefinition {
    species: Species::Alpaca,
    diet: Diet::Herbivore,
    max_health: 20.0,
    max_energy: 100.0,
    starve_seconds: 120.0,
    move_speed_wander: 1.6,
    move_speed_urgent: 4.5,
    vision_range: 12.0,
    catch_radius: 1.0,
    adult_age_seconds: 20.0,
    elder_age_seconds: 200.0,
    max_lifespan_seconds: 420.0,
    reproduction_energy_threshold_pct: 0.75,
    reproduction_energy_cost_pct: 0.25,
    reproduction_cooldown_seconds: 30.0,
    gestation_seconds: 12.0,
    mating_radius: 5.0,
    litter_size_min: 2,
    litter_size_max: 4,
    forage_trigger_pct: 0.85,
    eat_duration_seconds: 2.0,
    eat_efficiency: 1.0,
    max_chase_seconds: 12.0,
    hunt_success_chance: 0.6,
    energy_gain_per_meal_pct: 0.5,
    soft_population_cap: 55,
};

pub const DEER: SpeciesDefinition = SpeciesDefinition {
    species: Species::Deer,
    diet: Diet::Herbivore,
    max_health: 40.0,
    max_energy: 150.0,
    starve_seconds: 240.0,
    move_speed_wander: 1.8,
    move_speed_urgent: 4.8,
    vision_range: 16.0,
    catch_radius: 1.2,
    adult_age_seconds: 30.0,
    elder_age_seconds: 300.0,
    max_lifespan_seconds: 600.0,
    reproduction_energy_threshold_pct: 0.75,
    reproduction_energy_cost_pct: 0.25,
    reproduction_cooldown_seconds: 90.0,
    gestation_seconds: 15.0,
    mating_radius: 6.0,
    litter_size_min: 1,
    litter_size_max: 2,
    forage_trigger_pct: 0.85,
    eat_duration_seconds: 3.0,
    eat_efficiency: 1.0,
    max_chase_seconds: 15.0,
    hunt_success_chance: 0.6,
    energy_gain_per_meal_pct: 0.5,
    soft_population_cap: 24,
};

pub const WOLF: SpeciesDefinition = SpeciesDefinition {
    species: Species::Wolf,
    diet: Diet::Carnivore,
    max_health: 60.0,
    max_energy: 180.0,
    starve_seconds: 320.0,
    move_speed_wander: 2.0,
    move_speed_urgent: 5.0,
    vision_range: 20.0,
    catch_radius: 1.5,
    adult_age_seconds: 30.0,
    elder_age_seconds: 400.0,
    max_lifespan_seconds: 520.0,
    reproduction_energy_threshold_pct: 0.8,
    reproduction_energy_cost_pct: 0.3,
    reproduction_cooldown_seconds: 150.0,
    gestation_seconds: 18.0,
    mating_radius: 8.0,
    litter_size_min: 1,
    litter_size_max: 2,
    forage_trigger_pct: 0.85,
    eat_duration_seconds: 0.0,
    eat_efficiency: 0.0,
    max_chase_seconds: 18.0,
    hunt_success_chance: 0.65,
    energy_gain_per_meal_pct: 0.6,
    soft_population_cap: 6,
};

pub const FOX: SpeciesDefinition = SpeciesDefinition {
    species: Species::Fox,
    diet: Diet::Carnivore,
    max_health: 30.0,
    max_energy: 90.0,
    starve_seconds: 200.0,
    move_speed_wander: 1.8,
    move_speed_urgent: 5.5,
    vision_range: 14.0,
    catch_radius: 1.0,
    adult_age_seconds: 20.0,
    elder_age_seconds: 180.0,
    max_lifespan_seconds: 300.0,
    reproduction_energy_threshold_pct: 0.8,
    reproduction_energy_cost_pct: 0.25,
    reproduction_cooldown_seconds: 90.0,
    gestation_seconds: 14.0,
    mating_radius: 6.0,
    litter_size_min: 1,
    litter_size_max: 3,
    forage_trigger_pct: 0.85,
    eat_duration_seconds: 0.0,
    eat_efficiency: 0.0,
    max_chase_seconds: 14.0,
    hunt_success_chance: 0.3,
    energy_gain_per_meal_pct: 0.55,
    soft_population_cap: 6,
};
