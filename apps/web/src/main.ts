import { World, Species } from "@habitat/sim-core";
import { createTerrain, EntityRenderer, CameraModeManager, PossessionCameraController, configureAssetLoader, SPECIES_NAMES } from "@habitat/render-core";
import { createScene } from "./render/scene";
import { raycastGroundPoint } from "./render/picking";
import { InputManager } from "./render/camera/InputManager";
import { ObserverCameraController } from "./render/camera/ObserverCameraController";
import { WILDLIFE_ASSETS, PROP_ASSETS } from "./render/assets/manifest";
import { Hud } from "./ui/hud";

const HALF_EXTENT = 50;
const PICK_RADIUS = 3;
const MAX_DT = 0.1;

configureAssetLoader((source) => fetch(source as string).then((r) => r.arrayBuffer()));

async function main() {
  const appHost = document.getElementById("app")!;
  const { scene, camera, renderer } = createScene(appHost);

  const input = new InputManager(renderer.domElement);
  const observerController = new ObserverCameraController(camera, renderer.domElement, HALF_EXTENT);
  const possessionController = new PossessionCameraController(camera, input);
  const cameraManager = new CameraModeManager(observerController, possessionController);

  const world = new World({
    halfExtent: HALF_EXTENT,
    grassPatches: 500,
    alpacas: 30,
    deer: 10,
    wolves: 3,
    foxes: 1,
    seed: Math.floor(Date.now() % 100000),
  });

  const entityRenderer = await EntityRenderer.create(scene, WILDLIFE_ASSETS);
  const terrain = await createTerrain(HALF_EXTENT, world.biomeZones, PROP_ASSETS);
  scene.add(terrain);

  let paused = false;
  let timeScale = 1;
  const hud = new Hud(
    () => {
      paused = !paused;
      world.paused = paused;
    },
    (scale) => {
      timeScale = scale;
      paused = false;
      world.paused = false;
      world.timeScale = scale;
    },
  );
  world.timeScale = timeScale;

  renderer.domElement.addEventListener("click", (event) => {
    if (cameraManager.mode !== "observer") return;
    const ground = raycastGroundPoint(camera, renderer, event.clientX, event.clientY);
    if (!ground) return;
    const entity = world.pickEntityAt(ground.x, ground.z, PICK_RADIUS);
    if (entity !== null) {
      world.possess(entity);
    }
  });

  window.addEventListener("keydown", (event) => {
    if (event.code === "Escape" && cameraManager.mode === "possession") {
      world.releasePossession();
    }
  });

  let lastTime = performance.now();

  function frame() {
    const now = performance.now();
    const dt = Math.min(MAX_DT, (now - lastTime) / 1000);
    lastTime = now;

    const possessedEntity = world.possessedEntity();
    const isPossessing = possessedEntity !== null;
    if (isPossessing && cameraManager.mode === "observer") {
      cameraManager.enterPossession();
    } else if (!isPossessing && cameraManager.mode === "possession") {
      cameraManager.enterObserver();
    }

    if (isPossessing) {
      const { dx, dz } = cameraManager.possession.getMoveDirection();
      const action = cameraManager.possession.isActionPressed();
      world.setPlayerInput(possessedEntity, { x: dx, y: 0, z: dz }, action);
    }

    world.tick(dt);

    const simFrame = world.exportFrame();
    entityRenderer.update(simFrame, dt);

    let possessedX = 0;
    let possessedZ = 0;
    let possessedSpecies: Species | null = null;
    if (isPossessing) {
      for (let i = 0; i < simFrame.aliveCount; i++) {
        if (simFrame.entityBits[i] === possessedEntity) {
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
      [Species.Grass]: world.populationCount(Species.Grass),
      [Species.Alpaca]: world.populationCount(Species.Alpaca),
      [Species.Deer]: world.populationCount(Species.Deer),
      [Species.Wolf]: world.populationCount(Species.Wolf),
      [Species.Fox]: world.populationCount(Species.Fox),
    };
    hud.update({
      populations,
      mode: cameraManager.mode,
      possessedLabel: possessedSpecies !== null ? SPECIES_NAMES[possessedSpecies] : undefined,
      healthPct: isPossessing ? (world.entityHealthPct(possessedEntity) ?? undefined) : undefined,
      energyPct: isPossessing ? (world.entityEnergyPct(possessedEntity) ?? undefined) : undefined,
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
