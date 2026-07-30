import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { ObserverController } from "@habitat/render-core";

/** Free/god-mode camera — an orbit rig fits the single bounded habitat much better than a
 * full fly-cam, since there's one small area to look at rather than an open world. */
export class ObserverCameraController implements ObserverController {
  private controls: OrbitControls;

  constructor(camera: THREE.PerspectiveCamera, domElement: HTMLElement, habitatHalfExtent: number) {
    this.controls = new OrbitControls(camera, domElement);
    this.controls.target.set(0, 0, 0);
    this.controls.minDistance = 5;
    this.controls.maxDistance = habitatHalfExtent * 2.5;
    this.controls.maxPolarAngle = Math.PI / 2.05;
    camera.position.set(habitatHalfExtent * 0.6, habitatHalfExtent * 0.7, habitatHalfExtent * 0.9);
    this.controls.update();
  }

  setEnabled(enabled: boolean): void {
    this.controls.enabled = enabled;
  }

  update(): void {
    this.controls.update();
  }
}
