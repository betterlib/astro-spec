import { astroSpecVitePlugin } from '@astro-spec/core/vite'
import type { AstroIntegration } from 'astro'
import { SPECS_PATH } from './specs-path'

const OPTIONS_MODULE_ID = 'virtual:astro-spec/toolbar-options'

const optionsVitePlugin = (options: { base: string; trailingSlash: string }) => ({
  name: 'astro-spec:toolbar-options',
  resolveId: (id: string) => (id === OPTIONS_MODULE_ID ? `\0${OPTIONS_MODULE_ID}` : undefined),
  load: (id: string) =>
    id === `\0${OPTIONS_MODULE_ID}` ? `export default ${JSON.stringify(options)}` : undefined,
})

const ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9z"/></svg>'

/**
 * Adds an Actions app to the Astro Dev Toolbar. It lists the project's actions, builds a form
 * from each input schema and shows the decoded result. It only runs in `astro dev`.
 *
 * @example
 * ```ts
 * // astro.config.mjs
 * import astroSpecToolbar from '@astro-spec/toolbar'
 *
 * export default defineConfig({ integrations: [astroSpecToolbar()] })
 * ```
 */
const astroSpecToolbar = (): AstroIntegration => ({
  name: '@astro-spec/toolbar',
  hooks: {
    'astro:config:setup': ({ config, command, injectRoute, updateConfig, addDevToolbarApp }) => {
      if (command !== 'dev') return
      updateConfig({
        vite: {
          plugins: [
            astroSpecVitePlugin({ srcDir: config.srcDir }),
            optionsVitePlugin({ base: config.base, trailingSlash: config.trailingSlash }),
          ],
          // The route and the app import virtual modules, which only resolve when Vite
          // bundles them; the dependency optimizer would try to bundle the app on its own.
          // Actions import `defineSpecAction` from @astro-spec/openapi, which imports
          // `astro:actions`, even when only the toolbar is installed as an integration.
          ssr: { noExternal: ['@astro-spec/openapi', '@astro-spec/toolbar'] },
          optimizeDeps: { exclude: ['@astro-spec/toolbar'] },
        },
      })
      injectRoute({
        pattern: SPECS_PATH,
        entrypoint: '@astro-spec/toolbar/specs-route',
        prerender: false,
      })
      addDevToolbarApp({
        id: 'astro-spec',
        name: 'Actions',
        icon: ICON,
        entrypoint: '@astro-spec/toolbar/app',
      })
    },
  },
})

export default astroSpecToolbar
