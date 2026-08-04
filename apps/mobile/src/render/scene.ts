import * as THREE from "three";
import { Renderer } from "expo-three";
import type { ExpoWebGLRenderingContext } from "expo-gl";

export interface SceneBundle {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: Renderer;
}

/** Native counterpart to apps/web's scene.ts — same fog/lights/camera setup, but the GL
 * context comes from `GLView.onContextCreate` instead of a DOM canvas, and sizing comes from
 * the context's drawing-buffer dimensions instead of `window.innerWidth/Height`. */
export function createScene(gl: ExpoWebGLRenderingContext): SceneBundle {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8fbfe0);
  scene.fog = new THREE.Fog(0x8fbfe0, 60, 180);

  const camera = new THREE.PerspectiveCamera(60, gl.drawingBufferWidth / gl.drawingBufferHeight, 0.1, 500);

  const renderer = new Renderer({ gl });
  renderer.setSize(gl.drawingBufferWidth, gl.drawingBufferHeight);
  renderer.setClearColor(0x8fbfe0, 1);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x3a5f3a, 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(40, 60, 20);
  scene.add(sun);

  return { scene, camera, renderer };
}
