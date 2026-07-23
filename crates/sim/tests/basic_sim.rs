use sim::{Species, World, WorldConfig};

#[test]
fn simulation_runs_without_panicking_and_stays_within_soft_caps() {
    let mut world = World::new(WorldConfig::default());

    // ~10 simulated minutes at a 0.1s step.
    for _ in 0..6000 {
        world.tick(0.1);
    }

    let alpacas = world.population_count(Species::Alpaca);
    let deer = world.population_count(Species::Deer);
    let wolves = world.population_count(Species::Wolf);
    let foxes = world.population_count(Species::Fox);
    eprintln!("after 10 simulated minutes: alpacas={alpacas} deer={deer} wolves={wolves} foxes={foxes}");

    // Soft caps throttle reproduction, but a tick's worth of litters can land slightly over
    // before the next cooldown kicks in — allow a small margin rather than an exact bound.
    assert!(alpacas <= 70, "alpaca population exploded past its soft cap: {alpacas}");
    assert!(deer <= 30, "deer population exploded past its soft cap: {deer}");
    assert!(wolves <= 12, "wolf population exploded past its soft cap: {wolves}");
    assert!(foxes <= 15, "fox population exploded past its soft cap: {foxes}");
}

#[test]
fn possession_swaps_control_without_crashing() {
    let mut world = World::new(WorldConfig::default());
    world.tick(0.1);

    let handle = world
        .ecs
        .query::<&sim::components::SpeciesTag>()
        .iter()
        .find(|(_, tag)| tag.0 == Species::Deer)
        .map(|(e, _)| e)
        .expect("at least one deer should exist");

    assert!(world.possess(handle));
    world.set_player_input(handle, glam::Vec3::new(1.0, 0.0, 0.0), false);
    for _ in 0..50 {
        world.tick(0.1);
    }
    assert_eq!(world.possessed_entity(), Some(handle));
    world.release_possession();
    assert_eq!(world.possessed_entity(), None);
}
