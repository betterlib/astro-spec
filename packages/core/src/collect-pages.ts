import type { PageModule } from './create-endpoint-specs'
import { pagePath } from './page-path'

/**
 * Pairs each module from `virtual:astro-spec/endpoints` with the OpenAPI path it serves, sorted
 * by path. The module keys are file paths that start with `pagesDirectory`.
 */
export const collectPages = (
  modules: Record<string, Record<string, unknown>>,
  pagesDirectory: string,
): PageModule[] =>
  Object.entries(modules)
    .flatMap(([file, module]) => {
      const path = pagePath(file.slice(pagesDirectory.length + 1))
      return path ? [{ path, module }] : []
    })
    .sort((a, b) => a.path.localeCompare(b.path))
