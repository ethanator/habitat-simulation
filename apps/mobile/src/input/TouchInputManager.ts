import type { InputSource } from "@habitat/render-core";

/**
 * Native counterpart to the web's `InputManager` — same `InputSource` contract
 * (`PossessionCameraController` is unchanged), but fed by touch gesture handlers in
 * `TouchControls.tsx` instead of keyboard/pointer-lock events. `setKeyDown` uses the same
 * string "codes" (`"KeyW"`, `"Space"`, etc.) the shared possession controller already checks,
 * so a virtual joystick just maps its drag direction onto the same discrete flags a keyboard
 * would set — no changes needed to the shared controller.
 */
export class TouchInputManager implements InputSource {
  private pressed = new Set<string>();
  private lookDeltaX = 0;
  private lookDeltaY = 0;
  private looking = false;

  isDown(code: string): boolean {
    return this.pressed.has(code);
  }

  setKeyDown(code: string, down: boolean): void {
    if (down) this.pressed.add(code);
    else this.pressed.delete(code);
  }

  addLookDelta(dx: number, dy: number): void {
    if (!this.looking) return;
    this.lookDeltaX += dx;
    this.lookDeltaY += dy;
  }

  consumeLookDelta(): { x: number; y: number } {
    const delta = { x: this.lookDeltaX, y: this.lookDeltaY };
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    return delta;
  }

  engageLook(): void {
    this.looking = true;
  }

  disengageLook(): void {
    this.looking = false;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
  }
}
