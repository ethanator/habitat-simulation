import * as THREE from "three";

const GLB_MAGIC = 0x46546c67; // "glTF"
const CHUNK_TYPE_JSON = 0x4e4f534a;
const CHUNK_TYPE_BIN = 0x004e4942;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type GlbJson = any;

function parseGlb(bytes: ArrayBuffer): { json: GlbJson; binChunk: Uint8Array | null } | null {
  const view = new DataView(bytes);
  if (bytes.byteLength < 12 || view.getUint32(0, true) !== GLB_MAGIC) return null;

  const totalLength = view.getUint32(8, true);
  let offset = 12;
  let json: GlbJson = null;
  let binChunk: Uint8Array | null = null;
  while (offset < totalLength) {
    const chunkLength = view.getUint32(offset, true);
    const chunkType = view.getUint32(offset + 4, true);
    const chunkData = new Uint8Array(bytes, offset + 8, chunkLength);
    if (chunkType === CHUNK_TYPE_JSON) {
      json = JSON.parse(new TextDecoder().decode(chunkData));
    } else if (chunkType === CHUNK_TYPE_BIN) {
      binChunk = chunkData;
    }
    offset += 8 + chunkLength;
  }
  return json ? { json, binChunk } : null;
}

/** Reads width/height straight out of a PNG's IHDR chunk (always the first chunk, at a fixed
 * offset) — avoids an async round-trip through a native API just to learn the texture's size. */
function readPngDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  const isPng = bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (!isPng) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16, false), height: view.getUint32(20, false) };
}

const WEBGL_FILTERS: Record<number, THREE.MagnificationTextureFilter | THREE.MinificationTextureFilter> = {
  9728: THREE.NearestFilter,
  9729: THREE.LinearFilter,
  9984: THREE.NearestMipmapNearestFilter,
  9985: THREE.LinearMipmapNearestFilter,
  9986: THREE.NearestMipmapLinearFilter,
  9987: THREE.LinearMipmapLinearFilter,
};

const WEBGL_WRAPPINGS: Record<number, THREE.Wrapping> = {
  33071: THREE.ClampToEdgeWrapping,
  33648: THREE.MirroredRepeatWrapping,
  10497: THREE.RepeatWrapping,
};

/**
 * Writes raw image bytes somewhere the native texture-upload path can read them back from, and
 * returns a `file://` URI. expo-gl's `texImage2D` binding decodes images itself (via stb_image)
 * whenever the pixels argument is a plain `{ localUri }` object — no JS-side PNG decoding needed.
 */
export type NativeImageWriter = (bytes: Uint8Array, suggestedName: string) => Promise<string>;

let writeNativeImage: NativeImageWriter | undefined;

export function configureNativeImageWriter(writer: NativeImageWriter): void {
  writeNativeImage = writer;
}

/**
 * Fills in any `material.map` left `null` after GLTFLoader failed to decode an embedded
 * (bufferView) texture. Only relevant on native: `GLTFLoader`'s image pipeline decodes embedded
 * images via `Blob` + `URL.createObjectURL` + `Image`/`createImageBitmap` — none of which work
 * under Hermes — so those textures resolve to `null` there but load fine in a browser. No-op
 * unless `configureNativeImageWriter` has been called (web never calls it).
 *
 * Only single-material glTFs are supported: `GLTFLoader.parse`'s callback doesn't expose
 * `parser.associations`, so there's no reliable way to map a scene's (possibly deduplicated)
 * materials back to specific glTF texture indices once more than one material is involved.
 */
export async function repairMissingTextures(bytes: ArrayBuffer, scene: THREE.Object3D): Promise<void> {
  if (!writeNativeImage) return;

  const parsed = parseGlb(bytes);
  if (!parsed?.binChunk) return;
  const { json, binChunk } = parsed;
  if (!json.images?.length || json.materials?.length !== 1) return;

  const materialsNeedingRepair: THREE.MeshStandardMaterial[] = [];
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const std = material as THREE.MeshStandardMaterial;
      if (std.map === null && !materialsNeedingRepair.includes(std)) {
        materialsNeedingRepair.push(std);
      }
    }
  });
  if (materialsNeedingRepair.length === 0) return;

  const textureIndex = json.materials[0].pbrMetallicRoughness?.baseColorTexture?.index;
  if (textureIndex === undefined) return;

  const textureDef = json.textures[textureIndex];
  const imageDef = json.images[textureDef.source];
  if (imageDef.bufferView === undefined) return;

  const bufferView = json.bufferViews[imageDef.bufferView];
  const byteOffset = bufferView.byteOffset ?? 0;
  const imageBytes = binChunk.subarray(byteOffset, byteOffset + bufferView.byteLength);
  const dims = readPngDimensions(imageBytes);
  if (!dims) return;

  const localUri = await writeNativeImage(imageBytes, imageDef.name ?? `texture-${textureIndex}.png`);

  const sampler = (json.samplers ?? [])[textureDef.sampler] ?? {};
  const texture = new THREE.Texture();
  (texture as unknown as { isDataTexture: boolean }).isDataTexture = true;
  texture.image = { data: { localUri }, width: dims.width, height: dims.height } as unknown as HTMLImageElement;
  texture.flipY = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = (WEBGL_FILTERS[sampler.magFilter] ?? THREE.LinearFilter) as THREE.MagnificationTextureFilter;
  texture.minFilter = WEBGL_FILTERS[sampler.minFilter] ?? THREE.LinearMipmapLinearFilter;
  texture.wrapS = WEBGL_WRAPPINGS[sampler.wrapS] ?? THREE.RepeatWrapping;
  texture.wrapT = WEBGL_WRAPPINGS[sampler.wrapT] ?? THREE.RepeatWrapping;
  texture.needsUpdate = true;

  for (const material of materialsNeedingRepair) {
    material.map = texture;
    material.needsUpdate = true;
  }
}
