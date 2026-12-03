import { stringify } from 'devalue'
import { describe, expect, it } from 'vitest'
import { ActionClientError, type ActionRoute, createActionClient } from './runtime'

type Call = { url: string; headers: Headers; body: RequestInit['body'] }

const fakeFetch = (response: () => Response) => {
  const calls: Call[] = []
  const fetch = async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), headers: new Headers(init?.headers), body: init?.body })
    return response()
  }
  return { calls, fetch: fetch as typeof globalThis.fetch }
}

const devalueResponse = (value: unknown) =>
  new Response(stringify(value), { headers: { 'Content-Type': 'application/json+devalue' } })

const routes: Record<string, ActionRoute> = {
  ping: { path: '/_actions/ping', accept: 'json' },
  'user.get': { path: '/_actions/user.get', accept: 'json' },
  'user.create': { path: '/_actions/user.create', accept: 'form' },
}

type AnyAction = ((input?: unknown) => Promise<{ data: unknown; error: unknown }>) & {
  orThrow: (input?: unknown) => Promise<unknown>
}
type TestClient = { ping: AnyAction; user: { get: AnyAction; create: AnyAction } }

describe('createActionClient', () => {
  it('nests actions by the dots in their names and posts JSON to their path', async () => {
    const { calls, fetch } = fakeFetch(() => devalueResponse({ id: '1' }))
    const client = createActionClient<TestClient>(routes, { baseUrl: 'https://example.com', fetch })

    await client.user.get({ id: '1' })

    expect(calls).toHaveLength(1)
    expect(calls[0]?.url).toBe('https://example.com/_actions/user.get')
    expect(calls[0]?.headers.get('Content-Type')).toBe('application/json')
    expect(calls[0]?.body).toBe('{"id":"1"}')
  })

  it('sends no body for an action called without input, as Astro does', async () => {
    const { calls, fetch } = fakeFetch(() => new Response(null, { status: 204 }))
    const client = createActionClient<TestClient>(routes, { fetch })

    const result = await client.ping()

    expect(calls[0]?.body).toBeUndefined()
    expect(calls[0]?.headers.has('Content-Type')).toBe(false)
    expect(result).toEqual({ data: undefined, error: undefined })
  })

  it('decodes dates, maps and sets from a devalue result', async () => {
    const value = {
      at: new Date('2026-01-02T00:00:00.000Z'),
      tags: new Set(['a']),
      map: new Map([['k', 1]]),
    }
    const { fetch } = fakeFetch(() => devalueResponse(value))
    const client = createActionClient<TestClient>(routes, { fetch })

    expect(await client.user.get.orThrow({ id: '1' })).toEqual(value)
  })

  it('sends a form action object as form data, the way a browser form would', async () => {
    const { calls, fetch } = fakeFetch(() => devalueResponse(null))
    const client = createActionClient<TestClient>(routes, { fetch })

    await client.user.create({
      name: 'Ada',
      age: 36,
      admin: true,
      muted: false,
      nickname: undefined,
      tags: ['a', 'b'],
      born: new Date('1815-12-10T00:00:00.000Z'),
    })

    const body = calls[0]?.body
    expect(body).toBeInstanceOf(FormData)
    expect([...(body as FormData)]).toEqual([
      ['name', 'Ada'],
      ['age', '36'],
      ['admin', 'true'],
      ['tags', 'a'],
      ['tags', 'b'],
      ['born', '1815-12-10T00:00:00.000Z'],
    ])
    // fetch sets the multipart boundary itself.
    expect(calls[0]?.headers.has('Content-Type')).toBe(false)
  })

  it('passes FormData through unchanged', async () => {
    const { calls, fetch } = fakeFetch(() => devalueResponse(null))
    const client = createActionClient<TestClient>(routes, { fetch })
    const formData = new FormData()
    formData.set('name', 'Ada')

    await client.user.create(formData)

    expect(calls[0]?.body).toBe(formData)
  })

  it('sends the headers option, calling it before each request when it is a function', async () => {
    const { calls, fetch } = fakeFetch(() => devalueResponse(null))
    const tokens = ['first', 'second']
    const client = createActionClient<TestClient>(routes, {
      fetch,
      headers: () => ({ Authorization: `Bearer ${tokens.shift()}` }),
    })

    await client.ping()
    await client.ping()

    expect(calls.map(({ headers }) => headers.get('Authorization'))).toEqual([
      'Bearer first',
      'Bearer second',
    ])
  })

  it('returns an action error with its code, status and message', async () => {
    const body = { type: 'AstroActionError', code: 'NOT_FOUND', status: 404, message: 'No user' }
    const { fetch } = fakeFetch(() => Response.json(body, { status: 404 }))
    const client = createActionClient<TestClient>(routes, { fetch })

    const { data, error } = await client.user.get({ id: '2' })

    expect(data).toBeUndefined()
    expect(error).toBeInstanceOf(ActionClientError)
    expect(error).toMatchObject({ status: 404, code: 'NOT_FOUND', message: 'No user', body })
  })

  it('returns the invalid fields of an input error', async () => {
    const body = { type: 'AstroActionInputError', issues: [], fields: { id: ['Required'] } }
    const { fetch } = fakeFetch(() => Response.json(body, { status: 400 }))
    const client = createActionClient<TestClient>(routes, { fetch })

    const { error } = await client.user.get({})

    expect(error).toMatchObject({ status: 400, fields: { id: ['Required'] } })
  })

  it('keeps a body that is not JSON and names the error UNKNOWN', async () => {
    const { fetch } = fakeFetch(() => new Response('Bad gateway', { status: 502 }))
    const client = createActionClient<TestClient>(routes, { fetch })

    const { error } = await client.ping()

    expect(error).toMatchObject({ status: 502, code: 'UNKNOWN', body: 'Bad gateway' })
  })

  it('throws the error from orThrow', async () => {
    const body = { type: 'AstroActionError', code: 'FORBIDDEN', status: 403 }
    const { fetch } = fakeFetch(() => Response.json(body, { status: 403 }))
    const client = createActionClient<TestClient>(routes, { fetch })

    await expect(client.ping.orThrow()).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 })
  })
})
