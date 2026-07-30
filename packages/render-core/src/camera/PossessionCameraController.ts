import * as THREE from "three";
import type { InputSource } from "./InputSource";

const FOLLOW_DISTANCE = 6;
const FOLLOW_HEIGHT = 2.2;
const LOOK_HEIGHT = 1.0;
const LOOK_SENSITIVITY = 0.0025;

/** Third-person follow camera for the possessed creature. Movement input is expressed in
 * camera-relative directions here and consumed by the app's main loop to drive `setPlayerInput`. */
export class PossessionCameraController {
  private yaw = 0;
  private pitch = 0.35;
  private desiredPosition = new THREE.Vector3();
  private lookTarget = new THREE.Vector3();

  constructor(private camera: THREE.PerspectiveCamera, private input: InputSource) {}

  setEnabled(enabled: boolean): void {
    if (enabled) {
      this.input.engageLook();
    } else {
      this.input.disengageLook();
    }
  }

  update(dt: number, targetX: number, targetZ: number): void {
    const delta = this.input.consumeLookDelta();
    this.yaw -= delta.x * LOOK_SENSITIVITY;
    this.pitch = Math.min(1.3, Math.max(0.05, this.pitch - delta.y * LOOK_SENSITIVITY));

    const horizontalRadius = Math.cos(this.pitch) * FOLLOW_DISTANCE;
    const offsetX = Math.sin(this.yaw) * horizontalRadius;
    const offsetZ = Math.cos(this.yaw) * horizontalRadius;
    const offsetY = Math.sin(this.pitch) * FOLLOW_DISTANCE + FOLLOW_HEIGHT;

    this.desiredPosition.set(targetX + offsetX, offsetY, targetZ + offsetZ);
    const followLerp = 1 - Math.pow(0.0001, dt);
    this.camera.position.lerp(this.desiredPosition, followLerp);

    this.lookTarget.set(targetX, LOOK_HEIGHT, targetZ);
    this.camera.lookAt(this.lookTarget);
  }

  /** WASD/directional input relative to the camera's current yaw, so "forward" means "away
   * from the camera". */
  getMoveDirection(): { dx: number; dz: number } {
    let forward = 0;
    let strafe = 0;
    if (this.input.isDown("KeyW") || this.input.isDown("ArrowUp")) forward += 1;
    if (this.input.isDown("KeyS") || this.input.isDown("ArrowDown")) forward -= 1;
    if (this.input.isDown("KeyD") || this.input.isDown("ArrowRight")) strafe += 1;
    if (this.input.isDown("KeyA") || this.input.isDown("ArrowLeft")) strafe -= 1;

    if (forward === 0 && strafe === 0) return { dx: 0, dz: 0 };

    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    const dx = forwardX * forward + rightX * strafe;
    const dz = forwardZ * forward + rightZ * strafe;
    const length = Math.hypot(dx, dz) || 1;
    return { dx: dx / length, dz: dz / length };
  }

  isActionPressed(): boolean {
    return this.input.isDown("Space");
  }
}
