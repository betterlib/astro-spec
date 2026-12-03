import { parse } from 'devalue'

type HeadersInit = ConstructorParameters<typeof Headers>[0]

export type ClientOptions = {
  /** Prepended to each action path, such as `https://example.com`. Defaults to the current origin. */
  baseUrl?: string
  /** Headers sent with every call, or a function that returns them before each call. */
  headers?: HeadersInit | (() => HeadersInit | Promise<HeadersInit>)
  /** The fetch implementation to use. Defaults to the global `fetch`. */
  fetch?: typeof fetch
}

/** The error a call returns when the action responds with a status outside 200–299. */
export class ActionClientError extends Error {
  readonly status: number
  /** The action error code, such as `NOT_FOUND`, or `UNKNOWN` when the body has none. */
  readonly code: string
  /** The messages for each invalid field, when the input did not match the schema. */
  readonly fields: Record<string, string[] | undefined> | undefined
  /** The parsed JSON body, or the raw text when the body is not JSON. */
  readonly body: unknown

  constructor(status: number, body: unknown) {
    const details = (typeof body === 'object' && body !== null ? body : {}) as {
      code?: unknown
      message?: unknown
      fields?: Record<string, string[] | undefined>
    }
    super(
      typeof details.message === 'string' ? details.message : `Action failed with status ${status}`,
    )
    this.name = 'ActionClientError'
    this.status = status
    this.code = typeof details.code === 'string' ? details.code : 'UNKNOWN'
    this.fields = details.fields
    this.body = body
  }
}

export type SafeResult<Output> =
  | { data: Output; error: undefined }
  | { data: undefined; error: ActionClientError }

/**
 * Calling an action returns `{ data, error }` like Astro's own client, and never throws for an
 * error response. `orThrow` returns the data and throws the `ActionClientError` instead.
 */
export type Action<Args extends unknown[], Output> = ((
  ...args: Args
) => Promise<SafeResult<Output>>) & {
  orThrow: (...args: Args) => Promise<Output>
}

export type ActionRoute = { path: string; accept: 'json' | 'form' }

const formValue = (value: unknown) =>
  value instanceof Blob ? value : value instanceof Date ? value.toISOString() : String(value)

// Mirrors a browser form: an unchecked box, like an empty optional field, is left out.
const toFormData = (input: Record<string, unknown>) => {
  const formData = new FormData()
  for (const [name, value] of Object.entries(input)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item === undefined || item === null || item === false) continue
      formData.append(name, formValue(item))
    }
  }
  return formData
}

const requestBody = (route: ActionRoute, input: unknown) => {
  if (input === undefined) return undefined
  if (route.accept === 'json') return JSON.stringify(input)
  return input instanceof FormData ? input : toFormData(input as Record<string, unknown>)
}

const parseErrorBody = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

const callAction = async (
  route: ActionRoute,
  input: unknown,
  options: ClientOptions,
): Promise<SafeResult<unknown>> => {
  const headers = new Headers(
    typeof options.headers === 'function' ? await options.headers() : options.headers,
  )
  const body = requestBody(route, input)
  if (typeof body === 'string') headers.set('Content-Type', 'application/json')
  const response = await (options.fetch ?? fetch)(`${options.baseUrl ?? ''}${route.path}`, {
    method: 'POST',
    headers,
    ...(body === undefined ? {} : { body }),
  })
  const text = await response.text()
  if (!response.ok) {
    return { data: undefined, error: new ActionClientError(response.status, parseErrorBody(text)) }
  }
  // An action that returns nothing answers 204 with an empty body.
  if (text === '') return { data: undefined, error: undefined }
  const isDevalue = response.headers.get('Content-Type')?.includes('devalue') ?? false
  return { data: isDevalue ? parse(text) : JSON.parse(text), error: undefined }
}

/**
 * Builds a client with one function per action, nested by the dots in the action names. The
 * generated `createClient` calls this with the routes from the OpenAPI document.
 */
export const createActionClient = <Client>(
  routes: Record<string, ActionRoute>,
  options: ClientOptions = {},
) => {
  const client: Record<string, unknown> = {}
  for (const [name, route] of Object.entries(routes)) {
    const call = (input?: unknown) => callAction(route, input, options)
    const orThrow = async (input?: unknown) => {
      const result = await call(input)
      if (result.error) throw result.error
      return result.data
    }
    const keys = name.split('.')
    const parent = keys.slice(0, -1).reduce((node, key) => {
      node[key] ??= {}
      return node[key] as Record<string, unknown>
    }, client)
    parent[keys.at(-1) ?? name] = Object.assign(call, { orThrow })
  }
  return client as Client
}
