import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const ACTIONS_MODULE_ID = 'virtual:astro-spec/actions'
const SHIM_MODULE_ID = 'virtual:astro-spec/actions-shim'

const ACTION_FILE_CANDIDATES = ['ts', 'mts', 'js', 'mjs'].flatMap((extension) => [
  `actions.${extension}`,
  `actions/index.${extension}`,
])

const SCRIPT_FILE = /\.[cm]?[jt]sx?$/
const ASTRO_ACTIONS_SPECIFIER = /(\bfrom\s*|\bimport\s*\(\s*)(['"])astro:actions\2/g

// Vite module ids use forward slashes on every platform.
const toVitePath = (url: URL) => fileURLToPath(url).replaceAll('\\', '/')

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

export type AstroSpecVitePluginOptions = {
  /** Astro's `srcDir`. */
  srcDir: URL
}

/**
 * The Vite plugin every astro-spec integration adds. It provides `virtual:astro-spec/actions`,
 * which exports the project's `server` actions and an `AstroRuntime` for `createActionSpecs`.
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
export const astroSpecVitePlugin = ({ srcDir }: AstroSpecVitePluginOptions) => ({
  name: 'astro-spec:actions',
  enforce: 'pre' as const,
  resolveId(id: string) {
    if (id === ACTIONS_MODULE_ID || id === SHIM_MODULE_ID) return `\0${id}`
    return undefined
  },
  load(id: string) {
    if (id === `\0${ACTIONS_MODULE_ID}`) {
      const actionsFile = ACTION_FILE_CANDIDATES.map((file) => new URL(file, srcDir)).find((url) =>
        existsSync(url),
      )
      return actionsModuleCode(actionsFile)
    }
    if (id === `\0${SHIM_MODULE_ID}`) return shimModuleCode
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
})
