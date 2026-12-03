import type { AstroIntegration } from 'astro'
import type { ReferencePageOptions } from './render-reference-page'

export type AstroSpecUiOptions = {
  /** Where the reference page is served. Defaults to `/docs`. */
  path?: string
  /** The path `@astro-spec/openapi` serves the document at. Defaults to `/openapi.json`. */
  specPath?: string
  /** The page title. Defaults to `API Reference`. */
  title?: string
  /**
   * Whether the built site serves the page, as in `@astro-spec/openapi`. `astro dev` always
   * serves it. Set `production` of `@astro-spec/openapi` too, or the page has no document to show.
   */
  production?: false | 'prerender' | 'runtime'
  /** Defaults to the latest Scalar 1.x on jsDelivr. */
  scriptUrl?: string
  /** Extra [Scalar configuration](https://scalar.com/products/api-references/configuration). */
  configuration?: Record<string, unknown>
}

const OPTIONS_MODULE_ID = 'virtual:astro-spec/ui-options'

const optionsVitePlugin = (options: ReferencePageOptions) => ({
  name: 'astro-spec:ui-options',
  resolveId: (id: string) => (id === OPTIONS_MODULE_ID ? `\0${OPTIONS_MODULE_ID}` : undefined),
  load: (id: string) =>
    id === `\0${OPTIONS_MODULE_ID}` ? `export default ${JSON.stringify(options)}` : undefined,
})

/**
 * Serves a [Scalar](https://scalar.com) API Reference page for the document that
 * `@astro-spec/openapi` serves.
 *
 * @example
 * ```ts
 * // astro.config.mjs
 * import astroSpec from '@astro-spec/openapi'
 * import astroSpecUi from '@astro-spec/ui'
 *
 * export default defineConfig({
 *   integrations: [astroSpec(), astroSpecUi({ path: '/docs' })],
 * })
 * ```
 */
const astroSpecUi = ({
  path = '/docs',
  specPath = '/openapi.json',
  title = 'API Reference',
  production = false,
  scriptUrl = 'https://cdn.jsdelivr.net/npm/@scalar/api-reference@1/esm.js',
  configuration = {},
}: AstroSpecUiOptions = {}): AstroIntegration => ({
  name: '@astro-spec/ui',
  hooks: {
    'astro:config:setup': ({ config, command, injectRoute, updateConfig }) => {
      const specUrl = `${config.base.replace(/\/$/, '')}${specPath}`
      updateConfig({
        vite: {
          plugins: [optionsVitePlugin({ title, specUrl, scriptUrl, configuration })],
          // The page imports a virtual module, which only resolves when Vite bundles it.
          ssr: { noExternal: ['@astro-spec/ui'] },
        },
      })
      if (command === 'dev') {
        injectRoute({
          pattern: path,
          entrypoint: '@astro-spec/ui/reference-page.astro',
          prerender: false,
        })
      }
      if (command === 'build' && production) {
        injectRoute({
          pattern: path,
          entrypoint: '@astro-spec/ui/reference-page.astro',
          prerender: production === 'prerender',
        })
      }
    },
  },
})

export default astroSpecUi
