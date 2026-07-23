import * as THREE from "three";

const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPoint = new THREE.Vector3();

/**
 * Projects a mouse click into the habitat's ground plane (Y=0) and returns the world XZ
 * position. Entity selection then goes through `SimHandle.pick_entity_at(x, z, radius)` — a
 * position lookup in Rust — rather than InstancedMesh instanceIds, since instance order isn't
 * stable across frames (see entityRenderer.ts).
 */
export function raycastGroundPoint(
  camera: THREE.Camera,
  renderer: THREE.WebGLRenderer,
  clientX: number,
  clientY: number,
): { x: number; z: number } | null {
  const rect = renderer.domElement.getBoundingClientRect();
  const ndc = new THREE.Vector2(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.ray.intersectPlane(groundPlane, hitPoint);
  if (!hit) return null;
  return { x: hitPoint.x, z: hitPoint.z };
}
