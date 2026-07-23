use glam::Vec3;
use hecs::Entity;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Species {
    Grass,
    Alpaca,
    Deer,
    Wolf,
    Fox,
}

impl Species {
    pub fn as_u8(self) -> u8 {
        match self {
            Species::Grass => 0,
            Species::Alpaca => 1,
            Species::Deer => 2,
            Species::Wolf => 3,
            Species::Fox => 4,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Diet {
    Producer,
    Herbivore,
    Carnivore,
}

#[derive(Clone, Copy, Debug)]
pub struct SpeciesTag(pub Species);

#[derive(Clone, Copy, Debug)]
pub struct Transform {
    pub position: Vec3,
    pub heading: f32,
}

#[derive(Clone, Copy, Debug)]
pub struct Health {
    pub current: f32,
    pub max: f32,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum LifeStage {
    Juvenile,
    Adult,
    Elder,
}

#[derive(Clone, Copy, Debug)]
pub struct Age {
    pub seconds: f32,
    pub stage: LifeStage,
}

#[derive(Clone, Copy, Debug)]
pub struct Energy {
    pub current: f32,
    pub max: f32,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ReproState {
    Ineligible,
    Eligible,
    Gestating,
    Cooldown,
}

#[derive(Clone, Copy, Debug)]
pub struct Reproduction {
    pub state: ReproState,
    pub cooldown_remaining: f32,
    pub gestation_remaining: f32,
    /// Set while gestating so offspring can be attributed to both parents later (genetics hook).
    pub mate: Option<Entity>,
}

impl Default for Reproduction {
    fn default() -> Self {
        Self {
            state: ReproState::Ineligible,
            cooldown_remaining: 0.0,
            gestation_remaining: 0.0,
            mate: None,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum AIStateKind {
    Idle,
    Wander,
    Forage,
    Hunt,
    Flee,
    Eat,
    Dead,
}

#[derive(Clone, Copy, Debug)]
pub struct AIState {
    pub state: AIStateKind,
    pub timer: f32,
    /// Random wander target, re-picked periodically by the movement system.
    pub wander_target: Vec3,
}

impl Default for AIState {
    fn default() -> Self {
        Self {
            state: AIStateKind::Wander,
            timer: 0.0,
            wander_target: Vec3::ZERO,
        }
    }
}

#[derive(Clone, Copy, Debug, Default)]
pub struct Herbivore {
    pub forage_target: Option<Entity>,
}

#[derive(Clone, Copy, Debug, Default)]
pub struct Carnivore {
    pub hunt_target: Option<Entity>,
    pub chase_timer: f32,
    /// Gate on catch-roll frequency: without it, being in catch range for several ticks in a
    /// row would re-roll `hunt_success_chance` every tick (10Hz), making a catch near-certain
    /// within a fraction of a second instead of a real per-attempt probability.
    pub catch_attempt_cooldown: f32,
}

#[derive(Clone, Copy, Debug)]
pub struct Perception {
    pub vision_range: f32,
}

#[derive(Clone, Copy, Debug)]
pub struct PlantGrowth {
    pub growth_stage: f32,
    pub growth_rate_per_second: f32,
    /// Baked in at spawn time from this patch's biome — avoids a per-tick position lookup.
    pub growth_multiplier: f32,
    pub biomass_value: f32,
}

/// Reserved for the Phase 2 genetics pass. Unused in the MVP (all multipliers stay at 1.0),
/// but present now so reproduction/inheritance don't require a data-model rewrite later.
#[derive(Clone, Copy, Debug)]
pub struct GeneticModifiers {
    pub speed_modifier: f32,
    pub vision_modifier: f32,
    pub energy_efficiency_modifier: f32,
}

impl Default for GeneticModifiers {
    fn default() -> Self {
        Self {
            speed_modifier: 1.0,
            vision_modifier: 1.0,
            energy_efficiency_modifier: 1.0,
        }
    }
}

/// Marker: movement/AI systems skip this entity's decision-making and read player input instead.
#[derive(Clone, Copy, Debug, Default)]
pub struct PlayerControlled;

/// Attached only to the currently-possessed entity; refreshed every frame from JS via
/// `set_player_input`. `move_dir` is expected pre-normalized (or zero) in the XZ plane.
#[derive(Clone, Copy, Debug, Default)]
pub struct PlayerInput {
    pub move_dir: Vec3,
    pub action_requested: bool,
}
