/**
 * Metro resolves image imports to an asset id. Declared here so a component can
 * `import mark from '...png'` instead of a `require()`, which the lint rules
 * forbid everywhere else in the app.
 */
declare module '*.png' {
  const asset: number;
  export default asset;
}
