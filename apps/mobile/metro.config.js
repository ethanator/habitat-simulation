const { getDefaultConfig } = require("expo/metro-config");
const path = require("node:path");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

// Metro's default watch/resolve roots are just the project itself — extend them to the
// monorepo root so it can see the @habitat/sim-core and @habitat/render-core workspace
// packages, which live outside apps/mobile.
config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];

// Treat these as opaque binary assets (not source) so Metro serves them via `require()` +
// expo-asset instead of trying to parse them as JS/JSON.
config.resolver.assetExts.push("gltf", "glb", "bin");

module.exports = config;
