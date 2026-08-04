import { Asset } from "expo-asset";
import { File } from "expo-file-system";
import { configureAssetLoader } from "@habitat/render-core";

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
}
