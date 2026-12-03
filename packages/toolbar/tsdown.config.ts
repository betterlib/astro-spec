import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['src/index.ts', 'src/app.ts', 'src/specs-route.ts'],
  format: ['esm'],
  dts: true,
  clean: true,
  target: 'node22',
  platform: 'neutral',
  outExtensions: () => ({ js: '.mjs', dts: '.d.mts' }),
  external: [/^astro:/, /^virtual:astro-spec\//, /^node:/],
})
