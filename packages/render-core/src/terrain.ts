import * as THREE from "three";
import { Biome, type BiomeZone } from "@habitat/sim-core";
import { loadModel } from "./assets/loader";
import type { PropAsset, PropManifest } from "./assets/manifest";

const PROPS_PER_TYPE = 20;
const CLEAR_RADIUS_FRACTION = 0.25; // keep the middle of the habitat free of scattered props
const GROUND_SEGMENTS = 48;
// Fraction of a biome-affine prop's instances placed inside a matching zone rather than
// scattered uniformly — kept below 1.0 so every prop type still shows a little variety outside.
const BIOME_AFFINITY_FRACTION = 0.8;

const BIOME_COLORS: Record<Biome, THREE.Color> = {
  [Biome.Grassland]: new THREE.Color(0x4c7a3a),
  [Biome.Forest]: new THREE.Color(0x2e4d24),
  [Biome.Rocky]: new THREE.Color(0x8a7b6a),
};

/**
 * Flat ground — `getTerrainHeight` is kept as its own function rather than inlined so a later
 * heightmap/hills pass only needs to change this one place, not every call site that places
 * something on the ground.
 */
export function getTerrainHeight(_x: number, _z: number): number {
  return 0;
}

/** Mirrors `sim-core`'s `BiomeMap.biomeAt` — first zone containing the point wins. */
function biomeAt(zones: BiomeZone[], x: number, z: number): Biome {
  for (const zone of zones) {
    const dx = x - zone.center.x;
    const dz = z - zone.center.z;
    if (dx * dx + dz * dz <= zone.radius * zone.radius) {
      return zone.biome;
    }
  }
  return Biome.Grassland;
}

function firstMesh(object: THREE.Object3D): THREE.Mesh | null {
  let found: THREE.Mesh | null = null;
  object.traverse((child) => {
    if (!found && child instanceof THREE.Mesh) {
      found = child;
    }
  });
  return found;
}

function colorGroundByBiome(geometry: THREE.PlaneGeometry, zones: BiomeZone[]): void {
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const biome = biomeAt(zones, position.getX(i), position.getZ(i));
    const color = BIOME_COLORS[biome];
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
}

async function scatterProp(
  group: THREE.Group,
  prop: PropAsset,
  zones: BiomeZone[],
  halfExtent: number,
): Promise<void> {
  const model = await loadModel(prop.source);
  const template = firstMesh(model.scene);
  if (!template) return;

  const mesh = new THREE.InstancedMesh(template.geometry, template.material, PROPS_PER_TYPE);
  const clearRadius = halfExtent * CLEAR_RADIUS_FRACTION;
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();

  const matchingZones =
    prop.biomeAffinity !== undefined ? zones.filter((zone) => zone.biome === prop.biomeAffinity) : [];

  for (let i = 0; i < PROPS_PER_TYPE; i++) {
    if (matchingZones.length > 0 && Math.random() < BIOME_AFFINITY_FRACTION) {
      const zone = matchingZones[Math.floor(Math.random() * matchingZones.length)];
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * zone.radius;
      position.set(zone.center.x + Math.cos(angle) * radius, 0, zone.center.z + Math.sin(angle) * radius);
    } else {
      const angle = Math.random() * Math.PI * 2;
      const radius = clearRadius + Math.random() * (halfExtent * 0.92 - clearRadius);
      position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    }
    quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI * 2);
    const s = prop.scaleRange[0] + Math.random() * (prop.scaleRange[1] - prop.scaleRange[0]);
    scale.set(s, s, s);
    matrix.compose(position, quaternion, scale);
    mesh.setMatrixAt(i, matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  group.add(mesh);
}

export async function createTerrain(
  halfExtent: number,
  biomeZones: BiomeZone[],
  propAssets: PropManifest,
): Promise<THREE.Group> {
  const group = new THREE.Group();

  const groundGeometry = new THREE.PlaneGeometry(
    halfExtent * 2,
    halfExtent * 2,
    GROUND_SEGMENTS,
    GROUND_SEGMENTS,
  );
  groundGeometry.rotateX(-Math.PI / 2);
  colorGroundByBiome(groundGeometry, biomeZones);
  const ground = new THREE.Mesh(
    groundGeometry,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
  );
  group.add(ground);

  const boundary = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-halfExtent, 0.05, -halfExtent),
      new THREE.Vector3(halfExtent, 0.05, -halfExtent),
      new THREE.Vector3(halfExtent, 0.05, halfExtent),
      new THREE.Vector3(-halfExtent, 0.05, halfExtent),
    ]),
    new THREE.LineBasicMaterial({ color: 0xffe066 }),
  );
  group.add(boundary);

  await Promise.all(propAssets.map((prop) => scatterProp(group, prop, biomeZones, halfExtent)));

  return group;
}
