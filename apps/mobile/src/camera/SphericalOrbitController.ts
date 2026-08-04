import * as THREE from "three";
import type { ObserverController } from "@habitat/render-core";

const ROTATE_SPEED = 0.005;
const EPSILON = 0.001;

/**
 * Native counterpart to the web's `ObserverCameraController` (which wraps Three's DOM-only
 * `OrbitControls`). Replicates the same spherical-orbit-around-a-fixed-target behavior — pan to
 * orbit, pinch to zoom, clamped min/max distance and max polar angle — driven by deltas fed in
 * from `TouchControls.tsx`'s gesture handlers rather than owning any gesture recognition itself.
 */
export class SphericalOrbitController implements ObserverController {
  private spherical = new THREE.Spherical();
  private enabled = true;

  constructor(
    private camera: THREE.PerspectiveCamera,
    private minDistance: number,
    private maxDistance: number,
    private maxPolarAngle: number,
  ) {
    this.spherical.setFromVector3(camera.position);
    this.clampSpherical();
    this.applyToCamera();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  applyPanDelta(deltaX: number, deltaY: number): void {
    if (!this.enabled) return;
    this.spherical.theta -= deltaX * ROTATE_SPEED;
    this.spherical.phi -= deltaY * ROTATE_SPEED;
    this.clampSpherical();
  }

  applyZoomDelta(scaleFactor: number): void {
    if (!this.enabled) return;
    this.spherical.radius = THREE.MathUtils.clamp(this.spherical.radius / scaleFactor, this.minDistance, this.maxDistance);
  }

  private clampSpherical(): void {
    this.spherical.phi = THREE.MathUtils.clamp(this.spherical.phi, EPSILON, this.maxPolarAngle - EPSILON);
    this.spherical.radius = THREE.MathUtils.clamp(this.spherical.radius, this.minDistance, this.maxDistance);
  }

  private applyToCamera(): void {
    this.camera.position.setFromSpherical(this.spherical);
    this.camera.lookAt(0, 0, 0);
  }

  update(): void {
    this.applyToCamera();
  }
}
