// eslint-disable-next-line @typescript-eslint/no-require-imports
const { getDefaultConfig } = require('expo/metro-config');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { withUniwindConfig } = require('uniwind/metro');
const config = getDefaultConfig(__dirname);
// expo-sqlite on web loads wa-sqlite.wasm as an asset.
config.resolver.assetExts.push('wasm');
// withUniwindConfig must be the outermost wrapper (#65 uniwind unit).
module.exports = withUniwindConfig(config, {
  cssEntryFile: './global.css',
  dtsFile: './src/uniwind-types.d.ts',
});
