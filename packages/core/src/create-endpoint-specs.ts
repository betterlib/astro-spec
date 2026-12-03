import type { AstroRuntime } from './create-action-specs'
import { readEndpointMetadata } from './endpoint-metadata'
import { toJsonSchema } from './to-json-schema'

/** A script in `src/pages` and the OpenAPI path it serves, from `virtual:astro-spec/endpoints`. */
export type PageModule = { path: string; module: Record<string, unknown> }

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'] as const

export type EndpointSpec = ReturnType<typeof createEndpointSpecs>[number]

/**
 * Describes every endpoint handler made with `defineEndpoint` in the given page modules. Other
 * handlers, such as a plain `export const GET`, are left out.
 */
export const createEndpointSpecs = (
  pages: PageModule[],
  runtime: Pick<AstroRuntime, 'zod4ToJsonSchema'>,
) =>
  pages.flatMap(({ path, module }) =>
    METHODS.flatMap((method) => {
      const metadata = readEndpointMetadata(module[method])
      if (!metadata) return []
      const schema = (value: object | undefined, io: 'input' | 'output') =>
        value && toJsonSchema(value, io, runtime.zod4ToJsonSchema)
      return [
        {
          method,
          path,
          operationId: metadata.operationId ?? `${method} ${path}`,
          summary: metadata.summary,
          description: metadata.description,
          deprecated: metadata.deprecated ?? false,
          tags: metadata.tags,
          accept: metadata.accept ?? 'json',
          params: schema(metadata.params, 'input'),
          query: schema(metadata.query, 'input'),
          input: schema(metadata.input, 'input'),
          output: schema(metadata.output, 'output'),
          errors: Object.entries(metadata.errors ?? {}).map(([status, description]) => ({
            status: Number(status),
            description,
          })),
        },
      ]
    }),
  )
