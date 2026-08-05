import * as THREE from "three";
import { GLTFLoader, SkeletonUtils } from "three-stdlib";
import { repairMissingTextures } from "./glbTextureRepair";

export interface LoadedModel {
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
}

/**
 * Resolves an asset's platform-specific source reference to its raw bytes. `TSource` differs
 * by platform — a URL string on web, a resolved local URI (via `expo-asset`) on native — so
 * this is generic rather than assuming a string path; everything downstream (GLTFLoader.parse,
 * SkeletonUtils.clone) is shared regardless.
 */
export type ByteResolver = (source: unknown) => Promise<ArrayBuffer>;

const gltfLoader = new GLTFLoader();
const cache = new Map<unknown, Promise<LoadedModel>>();
let resolveBytes: ByteResolver | undefined;

/** Must be called once at app startup before any `loadModel` call. Kept as a module-level
 * configuration step (rather than a factory object) so `entityRenderer.ts`/`terrain.ts` can
 * import `loadModel`/`cloneModel` as plain functions, unchanged from how they were written. */
export function configureAssetLoader(resolver: ByteResolver): void {
  resolveBytes = resolver;
}

/**
 * Parses a model once per source and caches the result — callers clone from it, never re-parse.
 *
 * Always goes through `GLTFLoader.parse(bytes, ...)` rather than `loadAsync(url)`/`load(url)`:
 * THREE's URL-based loading path goes through its internal XHR-based `FileLoader`, which depends
 * on browser globals (`ProgressEvent`) that don't exist in React Native's JS runtime. Fetching
 * bytes first and parsing them directly works identically on both platforms.
 */
export function loadModel(source: unknown): Promise<LoadedModel> {
  if (!resolveBytes) {
    throw new Error("configureAssetLoader() must be called before loadModel()");
  }
  let pending = cache.get(source);
  if (!pending) {
    pending = resolveBytes(source).then(async (bytes) => {
      const gltf = await new Promise<{ scene: THREE.Object3D; animations: THREE.AnimationClip[] }>(
        (resolve, reject) => {
          gltfLoader.parse(bytes, "", (result) => resolve(result), reject);
        },
      );
      await repairMissingTextures(bytes, gltf.scene).catch((error) =>
        console.warn("repairMissingTextures failed:", error),
      );
      return { scene: gltf.scene, animations: gltf.animations };
    });
    cache.set(source, pending);
  }
  return pending;
}

/** Skinned meshes need `SkeletonUtils.clone` (re-links bone hierarchies) — a plain
 * `Object3D.clone()` shares bones across clones and animates them all in lockstep. */
export function cloneModel(model: LoadedModel): THREE.Object3D {
  return SkeletonUtils.clone(model.scene) as THREE.Object3D;
}
