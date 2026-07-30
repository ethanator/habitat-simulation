import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";

export interface LoadedModel {
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
}

const loader = new GLTFLoader();
const cache = new Map<string, Promise<LoadedModel>>();

/** Parses a model once per path and caches the result — callers clone from it, never re-parse. */
export function loadModel(path: string): Promise<LoadedModel> {
  let pending = cache.get(path);
  if (!pending) {
    pending = loader.loadAsync(path).then((gltf) => ({
      scene: gltf.scene,
      animations: gltf.animations,
    }));
    cache.set(path, pending);
  }
  return pending;
}

/** Skinned meshes need `SkeletonUtils.clone` (re-links bone hierarchies) — a plain
 * `Object3D.clone()` shares bones across clones and animates them all in lockstep. */
export function cloneModel(model: LoadedModel): THREE.Object3D {
  return cloneSkeleton(model.scene);
}
