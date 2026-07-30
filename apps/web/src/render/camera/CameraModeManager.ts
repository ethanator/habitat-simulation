import * as THREE from "three";
import { InputManager } from "./InputManager";
import { ObserverCameraController } from "./ObserverCameraController";
import { PossessionCameraController } from "./PossessionCameraController";

export type CameraMode = "observer" | "possession";

export class CameraModeManager {
  readonly input: InputManager;
  readonly observer: ObserverCameraController;
  readonly possession: PossessionCameraController;
  mode: CameraMode = "observer";

  constructor(camera: THREE.PerspectiveCamera, domElement: HTMLElement, habitatHalfExtent: number) {
    this.input = new InputManager(domElement);
    this.observer = new ObserverCameraController(camera, domElement, habitatHalfExtent);
    this.possession = new PossessionCameraController(camera, this.input);
  }

  enterPossession(): void {
    this.mode = "possession";
    this.observer.setEnabled(false);
    this.possession.setEnabled(true);
  }

  enterObserver(): void {
    this.mode = "observer";
    this.possession.setEnabled(false);
    this.observer.setEnabled(true);
  }

  update(dt: number, possessedX: number, possessedZ: number): void {
    if (this.mode === "observer") {
      this.observer.update();
    } else {
      this.possession.update(dt, possessedX, possessedZ);
    }
  }
}
