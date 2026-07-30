import { loadSim, readBiomeZones } from "./sim/simLoader";
import { readFrame } from "./sim/simBridge";
import { SPECIES_NAMES, Species } from "./sim/simTypes";
import { createScene } from "./render/scene";
import { createTerrain } from "./render/terrain";
import { EntityRenderer } from "./render/entityRenderer";
import { raycastGroundPoint } from "./render/picking";
import { CameraModeManager } from "./render/camera/CameraModeManager";
import { Hud } from "./ui/hud";

const HALF_EXTENT = 50;
const PICK_RADIUS = 3;
const MAX_DT = 0.1;

async function main() {
  const appHost = document.getElementById("app")!;
  const { scene, camera, renderer } = createScene(appHost);
  const cameraManager = new CameraModeManager(camera, renderer.domElement, HALF_EXTENT);

  const [{ handle: sim, memory }, entityRenderer] = await Promise.all([
    loadSim({
      halfExtent: HALF_EXTENT,
      grassPatches: 500,
      alpacas: 30,
      deer: 10,
      wolves: 3,
      foxes: 1,
      seed: Math.floor(Date.now() % 100000),
    }),
    EntityRenderer.create(scene),
  ]);

  const biomeZones = readBiomeZones(sim);
  const terrain = await createTerrain(HALF_EXTENT, biomeZones);
  scene.add(terrain);

  let paused = false;
  let timeScale = 1;
  const hud = new Hud(
    () => {
      paused = !paused;
      sim.set_paused(paused);
    },
    (scale) => {
      timeScale = scale;
      paused = false;
      sim.set_paused(false);
      sim.set_time_scale(scale);
    },
  );
  sim.set_time_scale(timeScale);

  renderer.domElement.addEventListener("click", (event) => {
    if (cameraManager.mode !== "observer") return;
    const ground = raycastGroundPoint(camera, renderer, event.clientX, event.clientY);
    if (!ground) return;
    const entityBits = sim.pick_entity_at(ground.x, ground.z, PICK_RADIUS);
    if (entityBits !== 0n) {
      sim.possess(entityBits);
    }
  });

  window.addEventListener("keydown", (event) => {
    if (event.code === "Escape" && cameraManager.mode === "possession") {
      sim.release_possession();
    }
  });

  let lastTime = performance.now();

  function frame() {
    const now = performance.now();
    const dt = Math.min(MAX_DT, (now - lastTime) / 1000);
    lastTime = now;

    const possessedBits = sim.possessed_entity_bits();
    const isPossessing = possessedBits !== 0n;
    if (isPossessing && cameraManager.mode === "observer") {
      cameraManager.enterPossession();
    } else if (!isPossessing && cameraManager.mode === "possession") {
      cameraManager.enterObserver();
    }

    if (isPossessing) {
      const { dx, dz } = cameraManager.possession.getMoveDirection();
      const action = cameraManager.possession.isActionPressed();
      sim.set_player_input(possessedBits, dx, dz, action);
    }

    sim.tick(dt);

    const simFrame = readFrame(sim, memory);
    entityRenderer.update(simFrame, dt);

    let possessedX = 0;
    let possessedZ = 0;
    let possessedSpecies: Species | null = null;
    if (isPossessing) {
      for (let i = 0; i < simFrame.aliveCount; i++) {
        if (simFrame.entityBits[i] === possessedBits) {
          possessedX = simFrame.positions[i * 3];
          possessedZ = simFrame.positions[i * 3 + 2];
          possessedSpecies = simFrame.species[i] as Species;
          break;
        }
      }
    }

    cameraManager.update(dt, possessedX, possessedZ);
    renderer.render(scene, camera);

    const populations = {
      [Species.Grass]: sim.population_count(Species.Grass),
      [Species.Alpaca]: sim.population_count(Species.Alpaca),
      [Species.Deer]: sim.population_count(Species.Deer),
      [Species.Wolf]: sim.population_count(Species.Wolf),
      [Species.Fox]: sim.population_count(Species.Fox),
    };
    hud.update({
      populations,
      mode: cameraManager.mode,
      possessedLabel: possessedSpecies !== null ? SPECIES_NAMES[possessedSpecies] : undefined,
      healthPct: isPossessing ? sim.entity_health_pct(possessedBits) : undefined,
      energyPct: isPossessing ? sim.entity_energy_pct(possessedBits) : undefined,
      paused,
      timeScale,
    });

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

main().catch((err) => {
  console.error("Failed to start habitat simulation:", err);
});
