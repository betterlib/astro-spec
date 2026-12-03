import { existsSync } from 'node:fs'
import { relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ACTIONS_MODULE_ID = 'virtual:astro-spec/actions'
const SHIM_MODULE_ID = 'virtual:astro-spec/actions-shim'
const ENDPOINTS_MODULE_ID = 'virtual:astro-spec/endpoints'
const VIRTUAL_MODULE_IDS = [ACTIONS_MODULE_ID, SHIM_MODULE_ID, ENDPOINTS_MODULE_ID]

const ACTION_FILE_CANDIDATES = ['ts', 'mts', 'js', 'mjs'].flatMap((extension) => [
  `actions.${extension}`,
  `actions/index.${extension}`,
])

const SCRIPT_FILE = /\.[cm]?[jt]sx?$/
const ASTRO_ACTIONS_SPECIFIER = /(\bfrom\s*|\bimport\s*\(\s*)(['"])astro:actions\2/g

// Vite module ids use forward slashes on every platform.
const toVitePath = (path: URL | string) =>
  (path instanceof URL ? fileURLToPath(path) : path).replaceAll('\\', '/')

const actionsModuleCode = (actionsFile: URL | undefined) => `
import { ActionError } from 'astro:actions'
import * as zod from 'astro/zod'
${actionsFile ? `export { server } from ${JSON.stringify(toVitePath(actionsFile))}` : 'export const server = {}'}
export const runtime = {
  zod4ToJsonSchema: zod.toJSONSchema,
  codeToStatus: (code) => ActionError.codeToStatus(code),
}
`

// Virtual modules are not transformed, so the shim's own import still reaches Astro.
// `export *` does not re-export `defineAction`: a local export takes precedence over a star export.
const shimModuleCode = `
import { defineAction as defineAstroAction } from 'astro:actions'
export * from 'astro:actions'
export const defineAction = (options) =>
  Object.assign(defineAstroAction(options), {
    [Symbol.for('astro-spec.action')]: { accept: options.accept, input: options.input },
  })
`

// Vite re-runs the glob, and reloads the modules that import it, when a page is added or removed.
// Astro does not route files or directories that start with an underscore.
const endpointsModuleCode = (pagesDirectory: string) => `
export const pagesDirectory = ${JSON.stringify(pagesDirectory)}
export const modules = import.meta.glob(
  ${JSON.stringify([`${pagesDirectory}/**/*.{ts,mts,js,mjs}`, '!**/*.d.ts', '!**/_*', '!**/_*/**'])},
  { eager: true },
)
`

type ModuleGraph = {
  getModuleById: (id: string) => object | undefined
  invalidateModule: (module: never) => void
}

type DevServer = {
  watcher: { on: (event: 'add' | 'unlink', listener: () => void) => void }
  moduleGraph?: ModuleGraph
  environments?: Record<string, { moduleGraph: ModuleGraph }>
}

export type AstroSpecVitePluginOptions = {
  /** Astro's `srcDir`. */
  srcDir: URL
}

/**
 * The Vite plugin every astro-spec integration adds. It provides `virtual:astro-spec/actions`,
 * which exports the project's `server` actions and an `AstroRuntime` for `createActionSpecs`,
 * and `virtual:astro-spec/endpoints`, which imports the script pages for `collectPages`.
 *
 * It also makes `defineAction` from `astro:actions` record `accept` and `input` in every script
 * outside `node_modules`, so actions documented without `defineSpecAction` still get their input
 * schema. The action behaves the same. Scripts outside `srcDir` count too, so actions written in
 * another workspace package are covered.
 *
 * @example
 * ```ts
 * updateConfig({ vite: { plugins: [astroSpecVitePlugin({ srcDir: config.srcDir })] } })
 * ```
 */
export const astroSpecVitePlugin = ({ srcDir }: AstroSpecVitePluginOptions) => {
  const pagesUrl = new URL('pages', srcDir)
  // Globs in virtual modules must start at the Vite root.
  let pagesDirectory = '/src/pages'
  return {
    name: 'astro-spec:actions',
    enforce: 'pre' as const,
    configResolved({ root }: { root: string }) {
      pagesDirectory = `/${toVitePath(relative(root, fileURLToPath(pagesUrl)))}`
    },
    resolveId(id: string) {
      return VIRTUAL_MODULE_IDS.includes(id) ? `\0${id}` : undefined
    },
    // Vite 6 re-runs the glob for a new page in the client graph only, so the server would keep
    // importing the old list. Invalidating the module in every graph makes the server load it again.
    configureServer(server: DevServer) {
      const invalidate = () => {
        const graphs = server.environments
          ? Object.values(server.environments).map(({ moduleGraph }) => moduleGraph)
          : [server.moduleGraph]
        for (const graph of graphs) {
          const module = graph?.getModuleById(`\0${ENDPOINTS_MODULE_ID}`)
          if (module) graph?.invalidateModule(module as never)
        }
      }
      server.watcher.on('add', invalidate)
      server.watcher.on('unlink', invalidate)
    },
    load(id: string) {
      if (id === `\0${ACTIONS_MODULE_ID}`) {
        const actionsFile = ACTION_FILE_CANDIDATES.map((file) => new URL(file, srcDir)).find(
          (url) => existsSync(url),
        )
        return actionsModuleCode(actionsFile)
      }
      if (id === `\0${SHIM_MODULE_ID}`) return shimModuleCode
      if (id === `\0${ENDPOINTS_MODULE_ID}`) return endpointsModuleCode(pagesDirectory)
      return undefined
    },
    // Rewriting the specifier works whatever order Vite runs resolveId hooks in; Astro's own
    // plugin resolves 'astro:actions' before a plugin added through the integration API can.
    transform(code: string, id: string) {
      const [path] = id.split('?')
      if (id.startsWith('\0') || path.includes('/node_modules/') || !SCRIPT_FILE.test(path)) {
        return undefined
      }
      if (!code.includes('astro:actions')) return undefined
      // Only specifiers change, never line breaks, so line numbers in stack traces stay right.
      return { code: code.replace(ASTRO_ACTIONS_SPECIFIER, `$1$2${SHIM_MODULE_ID}$2`), map: null }
    },
  }
}
