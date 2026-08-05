import { Asset } from "expo-asset";
import { File, Paths } from "expo-file-system";
import { configureAssetLoader, configureNativeImageWriter } from "@habitat/render-core";

let textureFileCounter = 0;

/**
 * Wires render-core's asset loader to read bytes the way the mobile rendering spike proved
 * reliable: resolve the `require()` module reference to a local file via `expo-asset`, then
 * read it with `expo-file-system`'s native `File.arrayBuffer()` — plain `fetch()` on a
 * `file://` URI was unreliable for multi-megabyte binary payloads in Hermes.
 */
export function setupAssetLoader(): void {
  configureAssetLoader(async (source) => {
    // The manifest always populates `source` with a Metro `require()` result (a module ID),
    // which is what Asset.fromModule expects — render-core's ByteResolver type is `unknown`
    // only because it's shared across platforms with a differently-typed web resolver.
    const asset = Asset.fromModule(source as number);
    await asset.downloadAsync();
    const uri = asset.localUri ?? asset.uri;
    const file = new File(uri);
    return file.arrayBuffer();
  });

  // Lets render-core's texture repair (see glbTextureRepair.ts) hand expo-gl's native image
  // decoder a `file://` URI for embedded glTF textures GLTFLoader couldn't decode itself.
  configureNativeImageWriter(async (bytes, suggestedName) => {
    const file = new File(Paths.cache, "habitat-textures", `${textureFileCounter++}-${suggestedName}`);
    file.create({ overwrite: true, intermediates: true });
    file.write(bytes);
    return file.uri;
  });
}
