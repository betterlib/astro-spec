import { stringify } from 'devalue'
import { HttpResponse, http } from 'msw'
import { fakeValue, type Schema } from './fake-value'

const DEVALUE = 'application/json+devalue'
const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch'] as const

type Operation = {
  operationId?: string
  responses?: Record<string, { content?: Record<string, { schema?: Schema }> }>
}

/** An OpenAPI 3.1 document, as far as the mocks read it, such as the parsed `openapi.json`. */
export type MockDocument = { paths?: Record<string, Record<string, unknown>> }

/** What an override receives: the request, the path parameters and the parsed body. */
export type MockRequest = {
  request: Request
  params: Record<string, string | readonly string[] | undefined>
  /** The JSON or form body as an object, or `undefined` without a body. */
  input: unknown
}

/** Returns the value to send, which is encoded like the real response, or a `Response`. */
export type MockOverride = (request: MockRequest) => unknown

export type MockOptions = {
  /**
   * Put in front of each path, such as `https://example.com`. Defaults to `*`, which matches
   * any origin.
   */
  baseUrl?: string
  /** Responses to use instead of generated data, by operation id: the action name, such as `user.get`, or the method and path of an endpoint, such as `GET /api/users/{id}`. */
  overrides?: Record<string, MockOverride>
}

const readInput = async (request: Request) => {
  const type = request.headers.get('Content-Type') ?? ''
  if (type.includes('application/json')) {
    const text = await request.text()
    return text === '' ? undefined : JSON.parse(text)
  }
  if (type.includes('multipart/form-data') || type.includes('application/x-www-form-urlencoded')) {
    return Object.fromEntries(await request.formData())
  }
  return undefined
}

const resolveRef = (document: MockDocument) => (ref: string) =>
  ref
    .slice(2)
    .split('/')
    .map((segment) => segment.replaceAll('~1', '/').replaceAll('~0', '~'))
    .reduce<unknown>(
      (node, key) => (node as Record<string, unknown> | undefined)?.[key],
      document,
    ) as Schema | undefined

const respond = (value: unknown, devalue: boolean) => {
  if (value instanceof Response) return value
  if (devalue) {
    // Astro answers an action that returns nothing with an empty 204.
    if (value === undefined) return new HttpResponse(null, { status: 204 })
    return new HttpResponse(stringify(value), { headers: { 'Content-Type': DEVALUE } })
  }
  return value === undefined
    ? new HttpResponse(null, { status: 200 })
    : HttpResponse.json(value as never)
}

/**
 * Creates [MSW](https://mswjs.io) handlers for every action and endpoint in an OpenAPI document
 * written by `@astro-spec/openapi`. Each answers with data generated from its success schema,
 * the same on every run, encoded the way Astro encodes it: devalue for actions, JSON for
 * endpoints. Pass `overrides` to answer an operation yourself.
 *
 * @example
 * ```ts
 * import { setupServer } from 'msw/node'
 * import document from '../openapi.json'
 *
 * const server = setupServer(
 *   ...createMockHandlers(document, {
 *     overrides: {
 *       'user.get': ({ input }) => ({ id: (input as { id: string }).id, name: 'Ada', createdAt: new Date() }),
 *     },
 *   }),
 * )
 * ```
 */
export const createMockHandlers = (
  document: MockDocument,
  { baseUrl = '*', overrides = {} }: MockOptions = {},
) =>
  Object.entries(document.paths ?? {}).flatMap(([path, item]) =>
    METHODS.flatMap((method) => {
      const operation = item[method] as Operation | undefined
      if (!operation) return []
      const operationId = operation.operationId ?? `${method.toUpperCase()} ${path}`
      const content = operation.responses?.['200']?.content
      const devalue = content?.[DEVALUE] !== undefined
      const schema = (devalue ? content?.[DEVALUE] : content?.['application/json'])?.schema
      const override = overrides[operationId]
      const url = `${baseUrl.replace(/\/$/, '')}${path.replace(/\{([^}]+)\}/g, ':$1')}`
      return [
        http[method](url, async ({ request, params }) => {
          if (override) {
            return respond(
              await override({ request, params, input: await readInput(request) }),
              devalue,
            )
          }
          const value =
            schema &&
            fakeValue(schema, {
              seed: operationId,
              dates: devalue ? 'date' : 'string',
              resolveRef: resolveRef(document),
            })
          return respond(value, devalue)
        }),
      ]
    }),
  )
