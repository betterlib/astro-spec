import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['src/index.ts', 'src/actions.ts', 'src/route.ts', 'src/artifact-route.ts'],
  format: ['esm'],
  // The bundled @astro-spec/core sources are outside this package's program, so their
  // declarations need a full TypeScript build.
  dts: { tsc: { eager: true } },
  clean: true,
  target: 'node22',
  platform: 'node',
  deps: { neverBundle: [/^astro:/, /^virtual:astro-spec\//] },
})
