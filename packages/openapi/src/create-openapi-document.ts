import type { ActionSpec } from '@astro-spec/core'
import { matchesActionPattern } from './matches-action-pattern'

export type OpenApiInfo = { title: string; version: string; description?: string }
export type OpenApiServer = { url: string; description?: string }

export type DocumentOptions = {
  info: OpenApiInfo
  servers: OpenApiServer[] | undefined
  /** Action name patterns to leave out, such as `internal.*`. */
  exclude: string[]
  /** Astro's `base`. */
  base: string
  /** Astro's `trailingSlash`; action URLs end with a slash only for `always`. */
  trailingSlash: 'always' | 'never' | 'ignore'
}

const ACTION_ERROR_REF = { $ref: '#/components/schemas/ActionError' }
const ACTION_INPUT_ERROR_REF = { $ref: '#/components/schemas/ActionInputError' }

const components = {
  schemas: {
    ActionError: {
      type: 'object',
      properties: {
        type: { const: 'AstroActionError' },
        code: { type: 'string' },
        status: { type: 'integer' },
        message: { type: 'string' },
      },
      required: ['type', 'code', 'status'],
    },
    ActionInputError: {
      type: 'object',
      properties: {
        type: { const: 'AstroActionInputError' },
        issues: { type: 'array', items: { type: 'object' } },
        fields: {
          type: 'object',
          additionalProperties: { type: 'array', items: { type: 'string' } },
        },
      },
      required: ['type', 'issues', 'fields'],
    },
  },
}

const actionPath = (name: string, { base, trailingSlash }: DocumentOptions) =>
  `${base.replace(/\/$/, '')}/_actions/${name}${trailingSlash === 'always' ? '/' : ''}`

const requestBody = ({ accept, input }: ActionSpec) => {
  if (accept === 'form') {
    // Astro rejects a form action called without FormData, even when it has no input schema.
    const media = { schema: input ?? { type: 'object' } }
    return {
      required: true,
      content: { 'multipart/form-data': media, 'application/x-www-form-urlencoded': media },
    }
  }
  return input && { required: true, content: { 'application/json': { schema: input } } }
}

const errorResponses = (errors: ActionSpec['errors']) => {
  const codesByStatus = Map.groupBy(errors, ({ status }) => status)
  return Object.fromEntries(
    Array.from(codesByStatus, ([status, entries]) => {
      const codes = [...new Set(entries.map(({ code }) => code))]
      return [
        String(status),
        {
          description: codes.join(', '),
          content: {
            'application/json': {
              schema: { allOf: [ACTION_ERROR_REF, { properties: { code: { enum: codes } } }] },
            },
          },
        },
      ]
    }),
  )
}

const operation = (spec: ActionSpec) => ({
  operationId: spec.name,
  summary: spec.summary,
  description: spec.description,
  deprecated: spec.deprecated || undefined,
  tags: spec.tags ?? (spec.name.includes('.') ? [spec.name.split('.')[0]] : undefined),
  requestBody: requestBody(spec),
  responses: {
    '200': {
      description: 'The value the action returned, serialized with devalue.',
      content: { 'application/json+devalue': { schema: spec.output ?? {} } },
    },
    ...(spec.input && {
      '400': {
        description: 'The input did not match the schema.',
        content: { 'application/json': { schema: ACTION_INPUT_ERROR_REF } },
      },
    }),
    ...errorResponses(spec.errors),
    default: {
      description: 'An error the action did not declare.',
      content: { 'application/json': { schema: ACTION_ERROR_REF } },
    },
  },
})

// JSON serialization drops the undefined fields left by optional metadata.
const withoutUndefined = <T>(value: T): T => JSON.parse(JSON.stringify(value))

/**
 * Builds an OpenAPI 3.1 document in which every action is a `POST` operation on its
 * `/_actions/<name>` URL.
 *
 * Successful responses use the `application/json+devalue` media type, because Astro serializes
 * action results with devalue; the schema describes the value after decoding.
 */
export const createOpenApiDocument = (specs: ActionSpec[], options: DocumentOptions) =>
  withoutUndefined({
    openapi: '3.1.0',
    info: options.info,
    servers: options.servers,
    paths: Object.fromEntries(
      specs
        .filter(
          ({ name }) => !options.exclude.some((pattern) => matchesActionPattern(name, pattern)),
        )
        .map((spec) => [actionPath(spec.name, options), { post: operation(spec) }]),
    ),
    components,
  })
