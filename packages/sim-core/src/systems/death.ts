import type { Ecs, EntityId } from "../ecs";
import type { Rng } from "../rng";
import { definition } from "../speciesData";

/** Single system, multiple trigger checks (starvation / old age / predation) — so a future
 * cause (disease) is just one more check here, not new despawn infrastructure. */
export function run(ecs: Ecs, rng: Rng, dt: number): EntityId[] {
  const dead: EntityId[] = [];

  for (const [entity, species] of ecs.speciesTags) {
    const health = ecs.healths.get(entity);
    const energy = ecs.energies.get(entity);
    const age = ecs.ages.get(entity);
    if (!health || !energy || !age) continue;

    const def = definition(species);
    const starved = energy.current <= 0;
    const predated = health.current <= 0;

    // Ramp old-age death probability from `elderAgeSeconds` up to a near-certainty by
    // `maxLifespanSeconds`, rather than a hard cutoff — a whole founder cohort spawned at the
    // same age would otherwise all expire on the exact same tick.
    let oldAge: boolean;
    if (age.seconds >= def.maxLifespanSeconds) {
      oldAge = true;
    } else if (age.seconds > def.elderAgeSeconds && def.maxLifespanSeconds > def.elderAgeSeconds) {
      const window = def.maxLifespanSeconds - def.elderAgeSeconds;
      const progress = (age.seconds - def.elderAgeSeconds) / window;
      // Peak hazard is chosen so integrating this ramp across the whole elder window gives
      // ~50% cumulative death odds by `maxLifespanSeconds` — the rest are caught by the hard
      // cutoff above. A tick-rate-independent hazard*dt roll (not a fixed per-tick constant)
      // keeps this from compounding into near-certain death within the first minute of
      // entering the elder stage.
      const peakHazardPerSecond = 1.5 / window;
      const hazardPerSecond = Math.min(Math.max(progress, 0), 1) * peakHazardPerSecond;
      oldAge = rng.chance(hazardPerSecond * dt);
    } else {
      oldAge = false;
    }

    if (starved || oldAge || predated) {
      dead.push(entity);
    }
  }

  for (const entity of dead) {
    ecs.despawn(entity);
  }

  return dead;
}
