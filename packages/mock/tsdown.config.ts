import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  dts: true,
  clean: true,
  target: 'node22',
  platform: 'neutral',
  outExtensions: () => ({ js: '.mjs', dts: '.d.mts' }),
})
