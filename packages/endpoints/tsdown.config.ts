import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  // The bundled @astro-spec/core sources are outside this package's program, so their
  // declarations need a full TypeScript build.
  dts: { tsc: { eager: true } },
  clean: true,
  target: 'node22',
  platform: 'node',
})
