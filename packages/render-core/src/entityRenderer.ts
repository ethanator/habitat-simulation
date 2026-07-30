import * as THREE from "three";
import { Species, type SimFrame } from "@habitat/sim-core";
import { getTerrainHeight } from "./terrain";
import { loadModel, cloneModel, type LoadedModel } from "./assets/loader";
import type { WildlifeManifest } from "./assets/manifest";

const MAX_GRASS_INSTANCES = 512;
const MOVEMENT_EPSILON = 0.01;
const CROSSFADE_SECONDS = 0.2;

const scratchQuaternion = new THREE.Quaternion();
const scratchScale = new THREE.Vector3(1, 1, 1);
const scratchMatrix = new THREE.Matrix4();
const upAxis = new THREE.Vector3(0, 1, 0);
const scratchPosA = new THREE.Vector3();
const scratchPosB = new THREE.Vector3();

interface PoolEntry {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  idleAction: THREE.AnimationAction;
  walkAction: THREE.AnimationAction;
  isWalking: boolean;
  lastX: number;
  lastZ: number;
}

/**
 * Animated wildlife (Deer/Wolf/Alpaca/Fox) can't share a single InstancedMesh buffer the way
 * grass does — skinned meshes need their own bone matrices. Each live entity gets its own cloned
 * model + AnimationMixer, pooled and diffed against the sim's entity set every frame (spawn on
 * first sight, dispose on death) — well within Three.js's normal budget at this population scale.
 */
class EntityVisualPool {
  private pool = new Map<bigint, PoolEntry>();
  private seenThisFrame = new Set<bigint>();

  constructor(
    private scene: THREE.Scene,
    private model: LoadedModel,
    private scale: number,
    private idleName: string,
    private walkName: string,
  ) {}

  update(frame: SimFrame, species: Species, dt: number): void {
    this.seenThisFrame.clear();

    for (let i = 0; i < frame.aliveCount; i++) {
      if ((frame.species[i] as Species) !== species) continue;
      const bits = frame.entityBits[i];
      this.seenThisFrame.add(bits);

      const x = frame.positions[i * 3];
      const z = frame.positions[i * 3 + 2];
      const y = frame.positions[i * 3 + 1] + getTerrainHeight(x, z);

      let entry = this.pool.get(bits);
      if (!entry) {
        entry = this.spawn();
        this.pool.set(bits, entry);
        entry.lastX = x;
        entry.lastZ = z;
      }

      entry.root.position.set(x, y, z);
      scratchQuaternion.setFromAxisAngle(upAxis, -frame.headings[i] + Math.PI / 2);
      entry.root.quaternion.copy(scratchQuaternion);

      scratchPosA.set(entry.lastX, 0, entry.lastZ);
      scratchPosB.set(x, 0, z);
      const moved = scratchPosA.distanceTo(scratchPosB) > MOVEMENT_EPSILON;
      if (moved !== entry.isWalking) {
        entry.isWalking = moved;
        const next = moved ? entry.walkAction : entry.idleAction;
        const prev = moved ? entry.idleAction : entry.walkAction;
        prev.fadeOut(CROSSFADE_SECONDS);
        next.reset().fadeIn(CROSSFADE_SECONDS).play();
      }
      entry.lastX = x;
      entry.lastZ = z;

      entry.mixer.update(dt);
    }

    for (const [bits, entry] of this.pool) {
      if (!this.seenThisFrame.has(bits)) {
        this.scene.remove(entry.root);
        this.pool.delete(bits);
      }
    }
  }

  private spawn(): PoolEntry {
    const root = cloneModel(this.model);
    root.scale.setScalar(this.scale);
    this.scene.add(root);

    const mixer = new THREE.AnimationMixer(root);
    const idleClip = THREE.AnimationClip.findByName(this.model.animations, this.idleName);
    const walkClip = THREE.AnimationClip.findByName(this.model.animations, this.walkName);
    const idleAction = mixer.clipAction(idleClip);
    const walkAction = mixer.clipAction(walkClip);
    idleAction.play();

    return {
      root,
      mixer,
      idleAction,
      walkAction,
      isWalking: false,
      lastX: 0,
      lastZ: 0,
    };
  }
}

/** Static, non-animated grass patches keep the original InstancedMesh approach. */
class GrassVisual {
  private mesh: THREE.InstancedMesh;

  constructor(scene: THREE.Scene) {
    const geometry = new THREE.ConeGeometry(0.35, 0.6, 6);
    const material = new THREE.MeshStandardMaterial({ color: 0x5fa83d, roughness: 0.9 });
    this.mesh = new THREE.InstancedMesh(geometry, material, MAX_GRASS_INSTANCES);
    this.mesh.count = 0;
    scene.add(this.mesh);
  }

  update(frame: SimFrame): void {
    let slot = 0;
    for (let i = 0; i < frame.aliveCount; i++) {
      if ((frame.species[i] as Species) !== Species.Grass) continue;
      if (slot >= MAX_GRASS_INSTANCES) break;

      const x = frame.positions[i * 3];
      const z = frame.positions[i * 3 + 2];
      const y = frame.positions[i * 3 + 1] + getTerrainHeight(x, z);
      const growthScale = 0.25 + 0.75 * frame.healthPct[i];

      scratchScale.set(growthScale, growthScale, growthScale);
      scratchQuaternion.identity();
      scratchMatrix.compose(new THREE.Vector3(x, y + 0.18, z), scratchQuaternion, scratchScale);
      this.mesh.setMatrixAt(slot, scratchMatrix);
      slot++;
    }
    this.mesh.count = slot;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const WILDLIFE_SPECIES = [Species.Deer, Species.Wolf, Species.Alpaca, Species.Fox] as const;

export class EntityRenderer {
  private grass: GrassVisual;
  private pools: Partial<Record<Species, EntityVisualPool>> = {};

  private constructor(scene: THREE.Scene) {
    this.grass = new GrassVisual(scene);
  }

  static async create(scene: THREE.Scene, wildlifeAssets: WildlifeManifest): Promise<EntityRenderer> {
    const renderer = new EntityRenderer(scene);
    await Promise.all(
      WILDLIFE_SPECIES.map(async (species) => {
        const asset = wildlifeAssets[species];
        if (!asset) return;
        const model = await loadModel(asset.source);
        const pool = new EntityVisualPool(
          scene,
          model,
          asset.scale,
          asset.clipNames.idle,
          asset.clipNames.walk,
        );
        renderer.pools[species] = pool;
      }),
    );
    return renderer;
  }

  update(frame: SimFrame, dt: number): void {
    this.grass.update(frame);
    for (const species of WILDLIFE_SPECIES) {
      this.pools[species]?.update(frame, species, dt);
    }
  }
}
