import { describe, expect, it } from "vitest";
import { DEFAULT_WORLD_CONFIG, World } from "./world";
import { Species } from "./components";

// Ports the two behavioral tests from crates/sim/tests/basic_sim.rs — same assertions,
// same tick counts, run against the TS port instead of the Rust reference.

describe("World", () => {
  it("runs without throwing and stays within soft caps", () => {
    const world = new World(DEFAULT_WORLD_CONFIG);

    // ~10 simulated minutes at a 0.1s step.
    for (let i = 0; i < 6000; i++) {
      world.tick(0.1);
    }

    const alpacas = world.populationCount(Species.Alpaca);
    const deer = world.populationCount(Species.Deer);
    const wolves = world.populationCount(Species.Wolf);
    const foxes = world.populationCount(Species.Fox);

    // Soft caps throttle reproduction, but a tick's worth of litters can land slightly over
    // before the next cooldown kicks in — allow the same margin as the Rust reference test.
    expect(alpacas, "alpaca population exploded past its soft cap").toBeLessThanOrEqual(70);
    expect(deer, "deer population exploded past its soft cap").toBeLessThanOrEqual(30);
    expect(wolves, "wolf population exploded past its soft cap").toBeLessThanOrEqual(12);
    expect(foxes, "fox population exploded past its soft cap").toBeLessThanOrEqual(15);
  });

  it("swaps control to a possessed entity without crashing", () => {
    const world = new World(DEFAULT_WORLD_CONFIG);
    world.tick(0.1);

    let deerEntity: bigint | undefined;
    for (const [entity, species] of world.ecs.speciesTags) {
      if (species === Species.Deer) {
        deerEntity = entity;
        break;
      }
    }
    expect(deerEntity, "at least one deer should exist").toBeDefined();

    expect(world.possess(deerEntity!)).toBe(true);
    world.setPlayerInput(deerEntity!, { x: 1, y: 0, z: 0 }, false);
    for (let i = 0; i < 50; i++) {
      world.tick(0.1);
    }
    expect(world.possessedEntity()).toBe(deerEntity);
    world.releasePossession();
    expect(world.possessedEntity()).toBeNull();
  });
});
