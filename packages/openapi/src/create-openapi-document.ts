import type { ActionSpec, EndpointSpec } from '@astro-spec/core'
import { matchesActionPattern } from './matches-action-pattern'

export type OpenApiInfo = { title: string; version: string; description?: string }
export type OpenApiServer = { url: string; description?: string }

export type DocumentOptions = {
  info: OpenApiInfo
  servers: OpenApiServer[] | undefined
  /**
   * Patterns to leave out: action names such as `internal.*`, and endpoint paths such as
   * `/api/internal/*`.
   */
  exclude: string[]
  /** Astro's `base`. */
  base: string
  /** Astro's `trailingSlash`; URLs end with a slash only for `always`. */
  trailingSlash: 'always' | 'never' | 'ignore'
}

const ACTION_ERROR_REF = { $ref: '#/components/schemas/ActionError' }
const ACTION_INPUT_ERROR_REF = { $ref: '#/components/schemas/ActionInputError' }
const ENDPOINT_INPUT_ERROR_REF = { $ref: '#/components/schemas/EndpointInputError' }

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
    EndpointInputError: {
      type: 'object',
      properties: {
        type: { const: 'EndpointInputError' },
        in: { enum: ['params', 'query', 'body'] },
        issues: { type: 'array', items: { type: 'object' } },
        fields: {
          type: 'object',
          additionalProperties: { type: 'array', items: { type: 'string' } },
        },
      },
      required: ['type', 'in', 'issues', 'fields'],
    },
  },
}

const withBase = (path: string, { base, trailingSlash }: DocumentOptions, hasExtension = false) => {
  const slash = trailingSlash === 'always' && !path.endsWith('/') && !hasExtension
  return `${base.replace(/\/$/, '')}${path}${slash ? '/' : ''}`
}

const actionPath = (name: string, options: DocumentOptions) =>
  withBase(`/_actions/${name}`, options)

const isExcluded = (nameOrPath: string, { exclude }: DocumentOptions) =>
  exclude.some((pattern) => matchesActionPattern(nameOrPath, pattern))

const formMedia = (schema: object) => ({
  'multipart/form-data': { schema },
  'application/x-www-form-urlencoded': { schema },
})

const requestBody = ({ accept, input }: ActionSpec) => {
  if (accept === 'form') {
    // Astro rejects a form action called without FormData, even when it has no input schema.
    return { required: true, content: formMedia(input ?? { type: 'object' }) }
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

type ErrorResponse = {
  description: string
  content?: { 'application/json': { schema: object } }
}

// A declared 400 joins the input error rather than replacing it: both can be answered.
const withInputError = (
  responses: Record<string, ErrorResponse>,
  inputError: { description: string; schema: object } | undefined,
) => {
  if (!inputError) return responses
  const declared = responses['400']
  const schema = declared
    ? { anyOf: [inputError.schema, declared.content?.['application/json'].schema ?? {}] }
    : inputError.schema
  return {
    ...responses,
    '400': {
      description: declared
        ? `${inputError.description} Or: ${declared.description}`
        : inputError.description,
      content: { 'application/json': { schema } },
    },
  }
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
    ...withInputError(
      errorResponses(spec.errors),
      spec.input && {
        description: 'The input did not match the schema.',
        schema: ACTION_INPUT_ERROR_REF,
      },
    ),
    default: {
      description: 'An error the action did not declare.',
      content: { 'application/json': { schema: ACTION_ERROR_REF } },
    },
  },
})

type JsonSchemaObject = { properties?: Record<string, object>; required?: string[] }

const endpointParameters = ({ path, params, query }: EndpointSpec) => {
  const paramsSchema = params as JsonSchemaObject | undefined
  const querySchema = query as JsonSchemaObject | undefined
  // OpenAPI requires every templated path segment to be declared, schema or not.
  const pathParameters = Array.from(path.matchAll(/\{([^}]+)\}/g), ([, name]) => ({
    name,
    in: 'path',
    required: true,
    schema: paramsSchema?.properties?.[name] ?? { type: 'string' },
  }))
  const queryParameters = Object.entries(querySchema?.properties ?? {}).map(([name, schema]) => ({
    name,
    in: 'query',
    required: querySchema?.required?.includes(name) || undefined,
    schema,
  }))
  const parameters = [...pathParameters, ...queryParameters]
  return parameters.length > 0 ? parameters : undefined
}

const endpointOperation = (spec: EndpointSpec) => ({
  operationId: spec.operationId,
  summary: spec.summary,
  description: spec.description,
  deprecated: spec.deprecated || undefined,
  tags: spec.tags,
  parameters: endpointParameters(spec),
  requestBody: spec.input && {
    required: true,
    content:
      spec.accept === 'form'
        ? formMedia(spec.input)
        : { 'application/json': { schema: spec.input } },
  },
  responses: {
    '200': {
      description: 'The value the handler returned.',
      ...(spec.output && { content: { 'application/json': { schema: spec.output } } }),
    },
    ...withInputError(
      Object.fromEntries(
        spec.errors.map(({ status, description }) => [String(status), { description }]),
      ),
      spec.params || spec.query || spec.input
        ? {
            description: 'The params, query or body did not match the schema.',
            schema: ENDPOINT_INPUT_ERROR_REF,
          }
        : undefined,
    ),
  },
})

const endpointPaths = (specs: EndpointSpec[], options: DocumentOptions) => {
  const paths: Record<string, Record<string, unknown>> = {}
  for (const spec of specs) {
    if (isExcluded(spec.path, options)) continue
    // A route with a file extension, such as /feed.json, never gets a trailing slash.
    const hasExtension = spec.path.split('/').at(-1)?.includes('.') ?? false
    const path = withBase(spec.path, options, hasExtension)
    paths[path] = { ...paths[path], [spec.method.toLowerCase()]: endpointOperation(spec) }
  }
  return paths
}

export type ActionOperation = ReturnType<typeof operation>

// JSON serialization drops the undefined fields left by optional metadata.
const withoutUndefined = <T>(value: T): T => JSON.parse(JSON.stringify(value))

/**
 * Builds an OpenAPI 3.1 document in which every action is a `POST` operation on its
 * `/_actions/<name>` URL, followed by the endpoints made with `defineEndpoint`.
 *
 * Successful action responses use the `application/json+devalue` media type, because Astro
 * serializes action results with devalue; the schema describes the value after decoding.
 */
export const createOpenApiDocument = (
  specs: ActionSpec[],
  options: DocumentOptions,
  endpoints: EndpointSpec[] = [],
) =>
  withoutUndefined({
    openapi: '3.1.0',
    info: options.info,
    servers: options.servers,
    paths: {
      ...Object.fromEntries(
        specs
          .filter(({ name }) => !isExcluded(name, options))
          .map((spec) => [actionPath(spec.name, options), { post: operation(spec) }]),
      ),
      ...endpointPaths(endpoints, options),
    },
    components,
  })
