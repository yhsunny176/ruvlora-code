import { defineConfig } from 'tsup';

/**
 * Bundles the compiled Vercel entry (dist/, emitted by `nest build` with decorator
 * metadata) into one CommonJS file. Vercel's Node launcher does not support
 * require() of ES modules, and NestJS 12 is ESM-only, so the unbundled CJS output
 * crashes at startup with ERR_REQUIRE_ESM. Bundling converts those packages to CJS.
 */

// Native (sharp, pg-native) or optional packages NestJS probes with try/require.
// They stay external: loaded from node_modules at runtime, or absent and skipped.
const RUNTIME_PACKAGES =
  'sharp|pg-native|class-transformer|class-validator|@mikro-orm/[^/]+|' +
  '@fastify/(?:static|view)|' +
  '@nestjs/(?:microservices|websockets|platform-express|typeorm|sequelize|mongoose|axios)';

const runtimePackage = new RegExp(`^(?:${RUNTIME_PACKAGES})(?:/|$)`);
const bundledPackage = new RegExp(`^(?!(?:${RUNTIME_PACKAGES})(?:/|$))`);

export default defineConfig({
  entry: { 'vercel-entry': 'dist/vercel-entry.js' },
  outDir: 'dist-vercel',
  format: ['cjs'],
  platform: 'node',
  target: 'node26',
  noExternal: [bundledPackage],
  external: [runtimePackage],
  keepNames: true,
  splitting: false,
  sourcemap: false,
  clean: true,
  dts: false,
});
