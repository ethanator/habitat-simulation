import type { BiomeMap } from "../biome";
import { moveSpeedMultiplier, visionMultiplier } from "../biome";
import { AIStateKind, type Transform } from "../components";
import type { Ecs, EntityId } from "../ecs";
import type { Rng } from "../rng";
import type { SpatialGrid } from "../spatial";
import { predatorsOf, definition } from "../speciesData";
import { clampToHalfExtent, normalizeOrZero, sub, type Vec3 } from "../vec3";

const WANDER_RADIUS = 22.0;
const WANDER_REPICK_SECONDS = 3.0;
const FLEE_SAFETY_MULTIPLIER = 1.3;
const ARRIVAL_EPSILON = 0.3;

export function run(
  ecs: Ecs,
  grid: SpatialGrid,
  biomeMap: BiomeMap,
  rng: Rng,
  dt: number,
  halfExtent: number,
): void {
  runFlee(ecs, grid, biomeMap, dt, halfExtent);
  runDirected(ecs, grid, biomeMap, rng, dt, halfExtent);
  runPlayer(ecs, biomeMap, dt, halfExtent);
}

function faceTowards(transform: Transform, delta: Vec3): void {
  if (delta.x * delta.x + delta.y * delta.y + delta.z * delta.z > 1e-6) {
    transform.heading = Math.atan2(delta.z, delta.x);
  }
}

/** Prey flee from the nearest predator whenever one is within vision range, overriding
 * whatever else they were doing (foraging, wandering) — predator proximity is always urgent. */
function runFlee(ecs: Ecs, grid: SpatialGrid, biomeMap: BiomeMap, dt: number, halfExtent: number): void {
  for (const [entity, species] of ecs.speciesTags) {
    if (ecs.playerControlled.has(entity)) continue;
    const predators = predatorsOf(species);
    if (predators.length === 0) continue;

    const transform = ecs.transforms.get(entity);
    const ai = ecs.aiStates.get(entity);
    if (!transform || !ai) continue;

    const def = definition(species);
    const biome = biomeMap.biomeAt(transform.position);
    const visionRange = def.visionRange * visionMultiplier(biome);
    const currentlyFleeing = ai.state === AIStateKind.Flee;
    const searchRadius = currentlyFleeing ? visionRange * FLEE_SAFETY_MULTIPLIER : visionRange;

    const nearest = grid.nearestWithin(transform.position, searchRadius, (candidate) => {
      const candidateSpecies = ecs.speciesTags.get(candidate);
      return candidateSpecies !== undefined && predators.includes(candidateSpecies);
    });

    if (nearest && (nearest.distance <= visionRange || currentlyFleeing)) {
      const predatorPos = grid.positionOf(nearest.entity);
      if (predatorPos) {
        const away = normalizeOrZero(sub(transform.position, predatorPos));
        const speed = def.moveSpeedUrgent * moveSpeedMultiplier(biome);
        const newPos = clampToHalfExtent(
          { x: transform.position.x + away.x * speed * dt, y: 0, z: transform.position.z + away.z * speed * dt },
          halfExtent,
        );
        faceTowards(transform, away);
        transform.position = newPos;
        ai.state = AIStateKind.Flee;
      }
    } else if (currentlyFleeing) {
      ai.state = AIStateKind.Wander;
    }
  }
}

function runDirected(
  ecs: Ecs,
  grid: SpatialGrid,
  biomeMap: BiomeMap,
  rng: Rng,
  dt: number,
  halfExtent: number,
): void {
  for (const [entity, species] of ecs.speciesTags) {
    if (ecs.playerControlled.has(entity)) continue;
    const ai = ecs.aiStates.get(entity);
    const transform = ecs.transforms.get(entity);
    if (!ai || !transform) continue;
    if (ai.state === AIStateKind.Flee || ai.state === AIStateKind.Eat) continue;

    const def = definition(species);
    if (def.moveSpeedWander <= 0 && def.moveSpeedUrgent <= 0) continue; // stationary species (plants)

    let targetPos: Vec3 | undefined;
    if (ai.state === AIStateKind.Forage) {
      const forageTarget = ecs.herbivores.get(entity)?.forageTarget ?? null;
      targetPos = forageTarget !== null ? grid.positionOf(forageTarget) : undefined;
    } else if (ai.state === AIStateKind.Hunt) {
      const huntTarget = ecs.carnivores.get(entity)?.huntTarget ?? null;
      targetPos = huntTarget !== null ? grid.positionOf(huntTarget) : undefined;
    }

    const baseSpeed = ai.state === AIStateKind.Hunt ? def.moveSpeedUrgent : def.moveSpeedWander;
    const speed = baseSpeed * moveSpeedMultiplier(biomeMap.biomeAt(transform.position));

    let dest: Vec3;
    if (ai.state === AIStateKind.Forage || ai.state === AIStateKind.Hunt) {
      dest = targetPos ?? transform.position;
    } else {
      ai.timer -= dt;
      let wt = ai.wanderTarget;
      const distToWt = Math.hypot(transform.position.x - wt.x, transform.position.z - wt.z);
      if (ai.timer <= 0 || distToWt < ARRIVAL_EPSILON) {
        const angle = rng.rangeF32(0, Math.PI * 2);
        const radius = rng.rangeF32(1, WANDER_RADIUS);
        wt = clampToHalfExtent(
          {
            x: transform.position.x + Math.cos(angle) * radius,
            y: 0,
            z: transform.position.z + Math.sin(angle) * radius,
          },
          halfExtent,
        );
        ai.timer = WANDER_REPICK_SECONDS;
      }
      ai.wanderTarget = wt;
      dest = wt;
    }

    const delta = sub(dest, transform.position);
    let step: Vec3 = { x: 0, y: 0, z: 0 };
    if (delta.x * delta.x + delta.y * delta.y + delta.z * delta.z > 1e-6) {
      const dir = normalizeOrZero(delta);
      step = { x: dir.x * speed * dt, y: 0, z: dir.z * speed * dt };
    }

    const newPos = clampToHalfExtent(
      { x: transform.position.x + step.x, y: 0, z: transform.position.z + step.z },
      halfExtent,
    );
    faceTowards(transform, step);
    transform.position = newPos;
  }
}

function runPlayer(ecs: Ecs, biomeMap: BiomeMap, dt: number, halfExtent: number): void {
  for (const entity of ecs.playerControlled) {
    const species = ecs.speciesTags.get(entity);
    const transform = ecs.transforms.get(entity);
    const input = ecs.playerInputs.get(entity);
    if (species === undefined || !transform || !input) continue;

    const def = definition(species);
    const dir = normalizeOrZero(input.moveDir);
    const speed = def.moveSpeedUrgent * moveSpeedMultiplier(biomeMap.biomeAt(transform.position));
    const newPos = clampToHalfExtent(
      { x: transform.position.x + dir.x * speed * dt, y: 0, z: transform.position.z + dir.z * speed * dt },
      halfExtent,
    );
    faceTowards(transform, dir);
    transform.position = newPos;
  }
}
