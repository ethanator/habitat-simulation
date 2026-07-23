use crate::components::PlantGrowth;
use crate::stat_resolver;

pub fn run(world: &mut hecs::World, dt: f32) {
    let multiplier = stat_resolver::environment_growth_multiplier();
    for (_, growth) in world.query_mut::<&mut PlantGrowth>() {
        let rate = growth.growth_rate_per_second * growth.growth_multiplier * multiplier;
        growth.growth_stage = (growth.growth_stage + rate * dt).min(1.0);
    }
}
