import type { ObserverController } from "./InputSource";
import type { PossessionCameraController } from "./PossessionCameraController";

export type CameraMode = "observer" | "possession";

/**
 * Orchestrates switching between the two camera controllers. Takes already-constructed
 * controllers rather than building them from a DOM element — each platform wires up its own
 * concrete `ObserverController` (DOM `OrbitControls` on web, a touch orbit rig on native) and
 * `PossessionCameraController` (shared, parameterized by an `InputSource`), so this
 * orchestration logic itself needs no platform-specific code at all.
 */
export class CameraModeManager {
  mode: CameraMode = "observer";

  constructor(
    private observerController: ObserverController,
    readonly possession: PossessionCameraController,
  ) {}

  enterPossession(): void {
    this.mode = "possession";
    this.observerController.setEnabled(false);
    this.possession.setEnabled(true);
  }

  enterObserver(): void {
    this.mode = "observer";
    this.possession.setEnabled(false);
    this.observerController.setEnabled(true);
  }

  update(dt: number, possessedX: number, possessedZ: number): void {
    if (this.mode === "observer") {
      this.observerController.update();
    } else {
      this.possession.update(dt, possessedX, possessedZ);
    }
  }
}
