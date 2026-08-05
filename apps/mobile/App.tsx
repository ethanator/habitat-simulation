import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { GLView } from "expo-gl";
import type { ExpoWebGLRenderingContext } from "expo-gl";
import * as THREE from "three";
import { World, Species } from "@habitat/sim-core";
import {
  createTerrain,
  EntityRenderer,
  CameraModeManager,
  PossessionCameraController,
  SPECIES_NAMES,
  type CameraMode,
  type HudState,
} from "@habitat/render-core";
import { createScene } from "./src/render/scene";
import { raycastGroundPoint } from "./src/render/picking";
import { TouchInputManager } from "./src/input/TouchInputManager";
import { SphericalOrbitController } from "./src/camera/SphericalOrbitController";
import { TouchControls } from "./src/TouchControls";
import { Hud } from "./src/ui/Hud";
import { WILDLIFE_ASSETS, PROP_ASSETS } from "./src/assets/manifest";
import { setupAssetLoader } from "./src/assets/byteResolver";

const HALF_EXTENT = 50;
const PICK_RADIUS = 3;
const MAX_DT = 0.1;

setupAssetLoader();

export default function App() {
  const [hudState, setHudState] = useState<HudState | null>(null);
  const [mode, setMode] = useState<CameraMode>("observer");

  const inputRef = useRef<TouchInputManager | null>(null);
  const orbitRef = useRef<SphericalOrbitController | null>(null);
  const worldRef = useRef<World | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const viewSizeRef = useRef({ width: 0, height: 0 });
  const pausedRef = useRef(false);
  const timeScaleRef = useRef(1);

  async function onContextCreate(gl: ExpoWebGLRenderingContext) {
    const { scene, camera, renderer } = createScene(gl);
    viewSizeRef.current = { width: gl.drawingBufferWidth, height: gl.drawingBufferHeight };
    cameraRef.current = camera;
    camera.position.set(HALF_EXTENT * 0.6, HALF_EXTENT * 0.7, HALF_EXTENT * 0.9);

    const input = new TouchInputManager();
    inputRef.current = input;
    const observerController = new SphericalOrbitController(camera, 5, HALF_EXTENT * 2.5, Math.PI / 2.05);
    orbitRef.current = observerController;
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
    worldRef.current = world;

    const entityRenderer = await EntityRenderer.create(scene, WILDLIFE_ASSETS);
    const terrain = await createTerrain(HALF_EXTENT, world.biomeZones, PROP_ASSETS);
    scene.add(terrain);

    // Empirically, expo-gl's first-ever draw call on this WebGL1 context fails silently (a
    // fully black frame, no error) when it's a complex material — but succeeds, and unblocks
    // every draw after it, when it's a trivial one submitted for real (in camera view, within
    // the far clip plane — a hidden/out-of-range warm-up object never actually rasterizes, so
    // it doesn't count).
    const warmup = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    warmup.position.set(0, 3, 0);
    scene.add(warmup);
    renderer.render(scene, camera);
    gl.endFrameEXP();
    scene.remove(warmup);

    let lastTime = Date.now();

    function frame() {
      requestAnimationFrame(frame);
      const now = Date.now();
      const dt = Math.min(MAX_DT, (now - lastTime) / 1000);
      lastTime = now;

      const possessedEntity = world.possessedEntity();
      const isPossessing = possessedEntity !== null;
      if (isPossessing && cameraManager.mode === "observer") {
        cameraManager.enterPossession();
        setMode("possession");
      } else if (!isPossessing && cameraManager.mode === "possession") {
        cameraManager.enterObserver();
        setMode("observer");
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
      gl.endFrameEXP();

      const populations = {
        [Species.Grass]: world.populationCount(Species.Grass),
        [Species.Alpaca]: world.populationCount(Species.Alpaca),
        [Species.Deer]: world.populationCount(Species.Deer),
        [Species.Wolf]: world.populationCount(Species.Wolf),
        [Species.Fox]: world.populationCount(Species.Fox),
      };
      setHudState({
        populations,
        mode: cameraManager.mode,
        possessedLabel: possessedSpecies !== null ? SPECIES_NAMES[possessedSpecies] : undefined,
        healthPct: isPossessing ? (world.entityHealthPct(possessedEntity) ?? undefined) : undefined,
        energyPct: isPossessing ? (world.entityEnergyPct(possessedEntity) ?? undefined) : undefined,
        paused: pausedRef.current,
        timeScale: timeScaleRef.current,
      });
    }
    frame();
  }

  function handleTapPick(x: number, y: number) {
    const world = worldRef.current;
    const camera = cameraRef.current;
    if (!world || !camera) return;
    const { width, height } = viewSizeRef.current;
    const ground = raycastGroundPoint(camera, width, height, x, y);
    if (!ground) return;
    const entity = world.pickEntityAt(ground.x, ground.z, PICK_RADIUS);
    if (entity !== null) world.possess(entity);
  }

  function handleTogglePause() {
    const world = worldRef.current;
    if (!world) return;
    pausedRef.current = !pausedRef.current;
    world.paused = pausedRef.current;
  }

  function handleSetTimeScale(scale: number) {
    const world = worldRef.current;
    if (!world) return;
    timeScaleRef.current = scale;
    pausedRef.current = false;
    world.paused = false;
    world.timeScale = scale;
  }

  return (
    <View style={styles.container}>
      <GLView style={StyleSheet.absoluteFill} onContextCreate={onContextCreate} />
      {inputRef.current && orbitRef.current && (
        <TouchControls
          mode={mode}
          input={inputRef.current}
          orbitController={orbitRef.current}
          onTapPick={handleTapPick}
        />
      )}
      {hudState && <Hud state={hudState} onTogglePause={handleTogglePause} onSetTimeScale={handleSetTimeScale} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
});
