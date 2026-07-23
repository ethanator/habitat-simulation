/** Normalizes keyboard + pointer-lock mouse-look input so both camera controllers read from
 * one place instead of each attaching their own listeners (which would leak across mode switches). */
export class InputManager {
  private pressed = new Set<string>();
  private mouseDeltaX = 0;
  private mouseDeltaY = 0;

  constructor(private domElement: HTMLElement) {
    window.addEventListener("keydown", (e) => this.pressed.add(e.code));
    window.addEventListener("keyup", (e) => this.pressed.delete(e.code));
    window.addEventListener("mousemove", (e) => {
      if (document.pointerLockElement === this.domElement) {
        this.mouseDeltaX += e.movementX;
        this.mouseDeltaY += e.movementY;
      }
    });
  }

  isDown(code: string): boolean {
    return this.pressed.has(code);
  }

  consumeMouseDelta(): { x: number; y: number } {
    const delta = { x: this.mouseDeltaX, y: this.mouseDeltaY };
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    return delta;
  }

  requestPointerLock(): void {
    this.domElement.requestPointerLock?.();
  }

  exitPointerLock(): void {
    if (document.pointerLockElement === this.domElement) {
      document.exitPointerLock?.();
    }
  }
}
