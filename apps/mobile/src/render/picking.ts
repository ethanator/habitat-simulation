import * as THREE from "three";

const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPoint = new THREE.Vector3();

/** Native counterpart to apps/web's picking.ts — same ground-plane raycast, but takes the
 * GLView's own layout dimensions instead of a DOM element's `getBoundingClientRect()`. */
export function raycastGroundPoint(
  camera: THREE.Camera,
  viewWidth: number,
  viewHeight: number,
  touchX: number,
  touchY: number,
): { x: number; z: number } | null {
  const ndc = new THREE.Vector2((touchX / viewWidth) * 2 - 1, -(touchY / viewHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.ray.intersectPlane(groundPlane, hitPoint);
  if (!hit) return null;
  return { x: hitPoint.x, z: hitPoint.z };
}
