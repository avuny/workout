// eslint-disable-next-line @typescript-eslint/no-require-imports
const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
// expo-sqlite on web loads wa-sqlite.wasm as an asset.
config.resolver.assetExts.push('wasm');
module.exports = config;
