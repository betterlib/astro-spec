import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['src/index.ts', 'src/route.ts', 'src/artifact-route.ts'],
  format: ['esm'],
  dts: true,
  clean: true,
  target: 'node22',
  platform: 'node',
  external: [/^astro:/, /^virtual:astro-spec\//],
})
