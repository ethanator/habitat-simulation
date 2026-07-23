use crate::components::{Age, Energy, GeneticModifiers, LifeStage, SpeciesTag};
use crate::species_data;
use crate::stat_resolver;

pub fn run(world: &mut hecs::World, dt: f32) {
    for (entity, (energy, tag)) in world.query::<(&mut Energy, &SpeciesTag)>().iter() {
        let genetics = world.get::<&GeneticModifiers>(entity).ok();
        let stats = stat_resolver::resolve(tag.0, genetics.as_deref());
        energy.current = (energy.current - stats.energy_drain_per_second * dt).max(0.0);
    }

    for (_, (age, tag)) in world.query_mut::<(&mut Age, &SpeciesTag)>() {
        age.seconds += dt;
        let def = species_data::definition(tag.0);
        age.stage = if age.seconds >= def.elder_age_seconds {
            LifeStage::Elder
        } else if age.seconds >= def.adult_age_seconds {
            LifeStage::Adult
        } else {
            LifeStage::Juvenile
        };
    }
}
