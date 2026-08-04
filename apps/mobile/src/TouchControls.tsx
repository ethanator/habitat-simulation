import { useMemo, useRef } from "react";
import { PanResponder, StyleSheet, View, type GestureResponderEvent, type PanResponderGestureState } from "react-native";
import type { CameraMode } from "@habitat/render-core";
import type { TouchInputManager } from "./input/TouchInputManager";
import type { SphericalOrbitController } from "./camera/SphericalOrbitController";

const TAP_MOVE_THRESHOLD = 8;
const JOYSTICK_RADIUS = 45;
const JOYSTICK_DEADZONE = 0.25;

interface Props {
  mode: CameraMode;
  input: TouchInputManager;
  orbitController: SphericalOrbitController;
  onTapPick: (x: number, y: number) => void;
}

function pinchDistance(touches: GestureResponderEvent["nativeEvent"]["touches"]): number | null {
  if (touches.length < 2) return null;
  const [a, b] = touches;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

/**
 * The one piece of UI this port genuinely adds rather than ports: touch replacements for
 * mouse-drag-to-orbit, pointer-lock-drag-to-look, click-to-possess, and WASD/Space. A background
 * responder covers the whole GL view (orbit/zoom/tap in observer mode, look-drag in possession
 * mode); the joystick and action button are separate responders only relevant while possessing.
 */
export function TouchControls({ mode, input, orbitController, onTapPick }: Props) {
  const lastPinchDistance = useRef<number | null>(null);
  const dragStart = useRef({ x: 0, y: 0 });
  const dragMoved = useRef(false);

  const backgroundResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt: GestureResponderEvent) => {
          dragStart.current = { x: evt.nativeEvent.pageX, y: evt.nativeEvent.pageY };
          dragMoved.current = false;
          lastPinchDistance.current = null;
        },
        onPanResponderMove: (evt: GestureResponderEvent, gesture: PanResponderGestureState) => {
          if (Math.abs(gesture.dx) + Math.abs(gesture.dy) > TAP_MOVE_THRESHOLD) {
            dragMoved.current = true;
          }

          if (mode === "possession") {
            input.addLookDelta(gesture.vx * -16, gesture.vy * -16);
            return;
          }

          const pinch = pinchDistance(evt.nativeEvent.touches);
          if (pinch !== null) {
            if (lastPinchDistance.current !== null) {
              orbitController.applyZoomDelta(pinch / lastPinchDistance.current);
            }
            lastPinchDistance.current = pinch;
          } else {
            lastPinchDistance.current = null;
            orbitController.applyPanDelta(gesture.vx * -16, gesture.vy * -16);
          }
        },
        onPanResponderRelease: (evt: GestureResponderEvent) => {
          if (mode === "observer" && !dragMoved.current) {
            onTapPick(evt.nativeEvent.pageX, evt.nativeEvent.pageY);
          }
        },
      }),
    [mode, input, orbitController, onTapPick],
  );

  const joystickCenter = useRef({ x: 0, y: 0 });
  const joystickResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt: GestureResponderEvent) => {
          joystickCenter.current = { x: evt.nativeEvent.locationX, y: evt.nativeEvent.locationY };
        },
        onPanResponderMove: (_evt: GestureResponderEvent, gesture: PanResponderGestureState) => {
          const nx = gesture.dx / JOYSTICK_RADIUS;
          const ny = gesture.dy / JOYSTICK_RADIUS;
          input.setKeyDown("KeyW", ny < -JOYSTICK_DEADZONE);
          input.setKeyDown("KeyS", ny > JOYSTICK_DEADZONE);
          input.setKeyDown("KeyA", nx < -JOYSTICK_DEADZONE);
          input.setKeyDown("KeyD", nx > JOYSTICK_DEADZONE);
        },
        onPanResponderRelease: () => {
          input.setKeyDown("KeyW", false);
          input.setKeyDown("KeyS", false);
          input.setKeyDown("KeyA", false);
          input.setKeyDown("KeyD", false);
        },
      }),
    [input],
  );

  return (
    <View style={StyleSheet.absoluteFill} {...backgroundResponder.panHandlers}>
      {mode === "possession" && (
        <>
          <View style={styles.joystickZone} {...joystickResponder.panHandlers}>
            <View style={styles.joystickBase} pointerEvents="none" />
          </View>
          <View
            style={styles.actionButton}
            {...PanResponder.create({
              onStartShouldSetPanResponder: () => true,
              onPanResponderGrant: () => input.setKeyDown("Space", true),
              onPanResponderRelease: () => input.setKeyDown("Space", false),
            }).panHandlers}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  joystickZone: {
    position: "absolute",
    left: 20,
    bottom: 40,
    width: JOYSTICK_RADIUS * 2,
    height: JOYSTICK_RADIUS * 2,
    borderRadius: JOYSTICK_RADIUS,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  joystickBase: {
    width: JOYSTICK_RADIUS,
    height: JOYSTICK_RADIUS,
    borderRadius: JOYSTICK_RADIUS / 2,
    backgroundColor: "rgba(255,255,255,0.25)",
  },
  actionButton: {
    position: "absolute",
    right: 30,
    bottom: 50,
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
});
