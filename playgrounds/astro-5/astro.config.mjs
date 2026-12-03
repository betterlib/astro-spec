import astroSpec from '@astro-spec/openapi'
import node from '@astrojs/node'
import { defineConfig } from 'astro/config'

export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  integrations: [
    astroSpec({
      info: { title: 'astro-spec playground', version: '5.0.0' },
      exclude: ['internal.*'],
      production: 'prerender',
      outputFile: 'openapi.json',
    }),
  ],
  vite: {
    // The shared actions live outside this project; resolve their imports from here.
    resolve: { dedupe: ['astro', '@astro-spec/core'] },
  },
})
