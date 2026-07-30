/**
 * Minimal input surface `PossessionCameraController` needs, abstracted away from any concrete
 * input mechanism so the same controller math works with the web's keyboard+pointer-lock
 * `InputManager` and a native touch-gesture equivalent. "Look" is deliberately platform-neutral
 * naming (not "mouse"/"pointer-lock") since native drives it from a drag gesture instead.
 */
export interface InputSource {
  isDown(code: string): boolean;
  consumeLookDelta(): { x: number; y: number };
  engageLook(): void;
  disengageLook(): void;
}

/** Shared shape for the free/god-mode camera controller — a DOM `OrbitControls` wrapper on
 * web, a hand-rolled touch orbit controller on native. */
export interface ObserverController {
  setEnabled(enabled: boolean): void;
  update(): void;
}
