import { attachEndpointMetadata, type EndpointSpecDetails } from '@astro-spec/core/endpoints'
import type { APIContext, APIRoute } from 'astro'

type Issue = { path: PropertyKey[]; message: string }

/** A Zod 3 or Zod 4 schema, or anything else with Zod's `safeParseAsync`. */
export type EndpointSchema = {
  safeParseAsync: (
    value: unknown,
  ) => Promise<{ success: true; data: unknown } | { success: false; error: { issues: Issue[] } }>
}

type Infer<S> = S extends {
  safeParseAsync: (value: unknown) => Promise<infer Result>
}
  ? Extract<Result, { success: true }> extends { data: infer Data }
    ? Data
    : never
  : undefined

type MaybePromise<T> = T | Promise<T>

export type EndpointOptions<
  Params extends EndpointSchema | undefined,
  Query extends EndpointSchema | undefined,
  Input extends EndpointSchema | undefined,
  Output extends EndpointSchema | undefined,
> = EndpointSpecDetails & {
  /** The route parameters, such as `id` in `[id].ts`. They arrive as strings. */
  params?: Params
  /** The query string. A repeated key arrives as an array of strings, any other as a string. */
  query?: Query
  /** The request body. */
  input?: Input
  /** How the body is sent: `json` (the default) or `form` for form data. */
  accept?: 'json' | 'form'
  /** The value the handler returns, sent as JSON. Only documented, not checked. */
  output?: Output
  /**
   * Returns the value to send as JSON with status 200, `undefined` for an empty 204 response,
   * or a `Response` to send as it is, such as an error.
   */
  handler: (
    data: { params: Infer<Params>; query: Infer<Query>; input: Infer<Input> },
    context: APIContext,
  ) => MaybePromise<Response | (Output extends EndpointSchema ? Infer<Output> : unknown)>
}

type FormValue = NonNullable<ReturnType<FormData['get']>>

type Location = 'params' | 'query' | 'body'

// Keeps a key with one value as a string, like URLSearchParams.get, and repeats as an array.
const entriesToObject = (entries: Iterable<[string, FormValue]>) => {
  const object: Record<string, FormValue | FormValue[]> = {}
  for (const [key, value] of entries) {
    const existing = object[key]
    object[key] =
      existing === undefined ? value : [...(Array.isArray(existing) ? existing : [existing]), value]
  }
  return object
}

const inputError = (location: Location, issues: Issue[]) =>
  Response.json(
    {
      type: 'EndpointInputError',
      in: location,
      issues,
      fields: Object.fromEntries(
        Array.from(
          Map.groupBy(
            issues.filter(({ path }) => path.length > 0),
            ({ path }) => String(path[0]),
          ),
          ([field, fieldIssues]) => [field, fieldIssues.map(({ message }) => message)],
        ),
      ),
    },
    { status: 400 },
  )

class InputError extends Error {
  readonly response: Response
  constructor(location: Location, issues: Issue[]) {
    super(`Invalid ${location}`)
    this.response = inputError(location, issues)
  }
}

const validate = async (
  schema: EndpointSchema | undefined,
  read: () => Promise<unknown>,
  location: Location,
) => {
  if (!schema) return undefined
  const result = await schema.safeParseAsync(await read())
  if (!result.success) throw new InputError(location, result.error.issues)
  return result.data
}

const readBody = async (request: Request, accept: 'json' | 'form') => {
  if (accept === 'form') {
    // formData() rejects a body of any other content type with a TypeError.
    const formData = await request.formData().catch(() => {
      throw new InputError('body', [{ path: [], message: 'The body is not form data.' }])
    })
    return entriesToObject(formData)
  }
  const text = await request.text()
  if (text === '') return undefined
  try {
    return JSON.parse(text)
  } catch {
    throw new InputError('body', [{ path: [], message: 'The body is not valid JSON.' }])
  }
}

/**
 * Defines an endpoint handler that checks its params, query and body with Zod schemas, and adds
 * itself to the OpenAPI document `@astro-spec/openapi` serves.
 *
 * Input that does not match answers 400 with `{ type: 'EndpointInputError', in, issues, fields }`
 * before the handler runs. Use it for `GET`, `POST` and the other method exports of a script in
 * `src/pages`.
 *
 * @example
 * ```ts
 * // src/pages/api/users/[id].ts
 * import { defineEndpoint } from '@astro-spec/endpoints'
 * import { z } from 'astro/zod'
 *
 * export const GET = defineEndpoint({
 *   summary: 'Get a user',
 *   params: z.object({ id: z.string() }),
 *   output: z.object({ id: z.string(), name: z.string() }),
 *   errors: { 404: 'No user has this id.' },
 *   handler: async ({ params }) => {
 *     const user = await db.findUser(params.id)
 *     return user ?? new Response(null, { status: 404 })
 *   },
 * })
 * ```
 */
export const defineEndpoint = <
  Params extends EndpointSchema | undefined = undefined,
  Query extends EndpointSchema | undefined = undefined,
  Input extends EndpointSchema | undefined = undefined,
  Output extends EndpointSchema | undefined = undefined,
>(
  options: EndpointOptions<Params, Query, Input, Output>,
): APIRoute => {
  const { params, query, input, accept = 'json', handler, ...details } = options
  const route: APIRoute = async (context) => {
    try {
      const data = {
        params: await validate(params, async () => context.params, 'params'),
        query: await validate(
          query,
          async () => entriesToObject(new URL(context.request.url).searchParams),
          'query',
        ),
        input: await validate(input, () => readBody(context.request, accept), 'body'),
      }
      const result = await handler(data as Parameters<typeof handler>[0], context)
      if (result instanceof Response) return result
      return result === undefined ? new Response(null, { status: 204 }) : Response.json(result)
    } catch (error) {
      if (error instanceof InputError) return error.response
      throw error
    }
  }
  return attachEndpointMetadata(route, { ...details, accept, params, query, input })
}
