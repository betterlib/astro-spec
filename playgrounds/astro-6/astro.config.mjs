import astroSpec from '@astro-spec/openapi'
import astroSpecToolbar from '@astro-spec/toolbar'
import astroSpecUi from '@astro-spec/ui'
import node from '@astrojs/node'
import { defineConfig } from 'astro/config'

export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  integrations: [
    astroSpec({
      info: { title: 'astro-spec playground', version: '6.0.0' },
      exclude: ['internal.*'],
      production: 'prerender',
      outputFile: 'openapi.json',
    }),
    astroSpecUi({ production: 'prerender' }),
    astroSpecToolbar(),
  ],
  vite: {
    // The shared actions live outside this project; resolve their imports from here.
    resolve: { dedupe: ['astro', '@astro-spec/endpoints', '@astro-spec/openapi'] },
  },
})
