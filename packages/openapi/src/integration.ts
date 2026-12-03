import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { astroSpecVitePlugin } from '@astro-spec/core/vite'
import type { AstroIntegration } from 'astro'
import type { DocumentOptions, OpenApiInfo, OpenApiServer } from './create-openapi-document'

export type AstroSpecOptions = {
  /** Where the document is served. Defaults to `/openapi.json`. */
  path?: string
  /** Defaults to `{ title: 'API', version: '1.0.0' }`. */
  info?: OpenApiInfo
  servers?: OpenApiServer[]
  /**
   * Patterns to leave out of the document: action names such as `internal.*`, and endpoint
   * paths such as `/api/internal/*`.
   */
  exclude?: string[]
  /**
   * Whether the built site serves the document. `astro dev` always serves it.
   *
   * - `false` (default): not served.
   * - `'prerender'`: written as a static file at build time.
   * - `'runtime'`: generated on each request; needs an adapter.
   */
  production?: false | 'prerender' | 'runtime'
  /**
   * A path relative to the project root to write the document to on `astro build`, such as
   * `openapi.json`, for checking it into the repository or comparing it in CI.
   */
  outputFile?: string
}

const OPTIONS_MODULE_ID = 'virtual:astro-spec/openapi-options'
const ARTIFACT_PATH = '_astro-spec/openapi.json'

const optionsVitePlugin = (options: DocumentOptions) => ({
  name: 'astro-spec:openapi-options',
  resolveId: (id: string) => (id === OPTIONS_MODULE_ID ? `\0${OPTIONS_MODULE_ID}` : undefined),
  load: (id: string) =>
    id === `\0${OPTIONS_MODULE_ID}` ? `export default ${JSON.stringify(options)}` : undefined,
})

type DevRequest = { url?: string }

// Vite's dev server answers with any file in the project root before Astro sees the request,
// so an outputFile such as openapi.json would shadow the live document at the same path.
// The document is served at an internal path, and requests for `path` are sent there first.
const devPathPlugin = (from: string, to: string) => ({
  name: 'astro-spec:openapi-dev-path',
  configureServer(server: {
    middlewares: {
      use: (handler: (req: DevRequest, res: unknown, next: () => void) => void) => void
    }
  }) {
    server.middlewares.use((req, _res, next) => {
      const [pathname, query] = (req.url ?? '').split('?')
      if (pathname === from) req.url = query === undefined ? to : `${to}?${query}`
      next()
    })
  },
})

/**
 * Serves an OpenAPI 3.1 document describing the project's Astro Actions.
 *
 * @example
 * ```ts
 * // astro.config.mjs
 * import astroSpec from '@astro-spec/openapi'
 *
 * export default defineConfig({
 *   integrations: [
 *     astroSpec({
 *       info: { title: 'My API', version: '1.0.0' },
 *       exclude: ['internal.*'],
 *       production: 'prerender',
 *     }),
 *   ],
 * })
 * ```
 */
const astroSpec = ({
  path = '/openapi.json',
  info = { title: 'API', version: '1.0.0' },
  servers,
  exclude = [],
  production = false,
  outputFile,
}: AstroSpecOptions = {}): AstroIntegration => {
  const outputUrl = { current: undefined as URL | undefined }
  return {
    name: '@astro-spec/openapi',
    hooks: {
      'astro:config:setup': ({ config, command, injectRoute, updateConfig }) => {
        updateConfig({
          vite: {
            plugins: [
              astroSpecVitePlugin({ srcDir: config.srcDir }),
              optionsVitePlugin({
                info,
                servers,
                exclude,
                base: config.base,
                trailingSlash: config.trailingSlash,
              }),
            ],
            // Both import Astro's virtual modules, which only resolve when Vite bundles them.
            ssr: { noExternal: ['@astro-spec/core', '@astro-spec/openapi'] },
          },
        })
        if (command === 'dev') {
          const base = config.base.replace(/\/$/, '')
          updateConfig({
            vite: { plugins: [devPathPlugin(`${base}${path}`, `${base}/${ARTIFACT_PATH}`)] },
          })
          injectRoute({
            pattern: `/${ARTIFACT_PATH}`,
            entrypoint: '@astro-spec/openapi/route',
            prerender: false,
          })
        }
        if (command !== 'build') return
        if (production) {
          injectRoute({
            pattern: path,
            entrypoint: '@astro-spec/openapi/route',
            prerender: production === 'prerender',
          })
        }
        if (outputFile) {
          outputUrl.current = new URL(outputFile, config.root)
          injectRoute({
            pattern: `/${ARTIFACT_PATH}`,
            entrypoint: '@astro-spec/openapi/artifact-route',
            prerender: true,
          })
        }
      },
      'astro:build:done': async ({ dir }) => {
        if (!outputUrl.current) return
        // The prerendered copy only exists to produce outputFile; it must not ship with the site.
        const artifact = new URL(ARTIFACT_PATH, dir)
        const document = JSON.parse(await readFile(artifact, 'utf8'))
        await mkdir(dirname(fileURLToPath(outputUrl.current)), { recursive: true })
        await writeFile(outputUrl.current, `${JSON.stringify(document, null, 2)}\n`)
        await rm(new URL('.', artifact), { recursive: true })
      },
    },
  }
}

export default astroSpec
