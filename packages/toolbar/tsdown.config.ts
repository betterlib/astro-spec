import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['src/index.ts', 'src/app.ts', 'src/specs-route.ts'],
  format: ['esm'],
  // The bundled @astro-spec/core sources are outside this package's program, so their
  // declarations need a full TypeScript build.
  dts: { tsc: { eager: true } },
  clean: true,
  target: 'node22',
  platform: 'neutral',
  outExtensions: () => ({ js: '.mjs', dts: '.d.mts' }),
  deps: { neverBundle: [/^astro:/, /^virtual:astro-spec\//, /^node:/] },
})
