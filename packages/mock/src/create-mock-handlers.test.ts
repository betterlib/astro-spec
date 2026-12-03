import { readFileSync } from 'node:fs'
import { parse } from 'devalue'
import { HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createMockHandlers, type MockDocument } from './create-mock-handlers'

// The document the Astro 7 playground builds, with its actions and endpoints.
const document = JSON.parse(
  readFileSync(new URL('../../../playgrounds/astro-7/openapi.json', import.meta.url), 'utf8'),
) as MockDocument

const server = setupServer(
  ...createMockHandlers(document, {
    baseUrl: 'https://example.com',
    overrides: {
      'user.create': ({ input }) => ({ id: 'new', ...(input as object) }),
      'GET /api/users/{id}': ({ params }) =>
        params.id === 'missing'
          ? new HttpResponse(null, { status: 404 })
          : { id: params.id, name: 'Ada' },
    },
  }),
)

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())

const post = (path: string, body?: RequestInit['body'], headers?: RequestInit['headers']) =>
  fetch(`https://example.com${path}`, { method: 'POST', body, headers })

describe('createMockHandlers', () => {
  it('answers an action with devalue data that matches its output schema', async () => {
    const response = await post('/_actions/user.get', '{"id":"1"}', {
      'Content-Type': 'application/json',
    })

    expect(response.headers.get('Content-Type')).toBe('application/json+devalue')
    const user = parse(await response.text())
    expect(user).toEqual({
      id: expect.any(String),
      name: expect.any(String),
      createdAt: expect.any(Date),
    })
  })

  it('answers the same data every time', async () => {
    const first = await (await post('/_actions/user.get')).text()
    const second = await (await post('/_actions/user.get')).text()

    expect(first).toBe(second)
  })

  it('answers 204 for an action without an output schema, as Astro does for undefined', async () => {
    expect((await post('/_actions/ping')).status).toBe(204)
  })

  it('passes the parsed form body to an override and encodes its result', async () => {
    const body = new FormData()
    body.set('name', 'Ada')

    const response = await post('/_actions/user.create', body)

    expect(parse(await response.text())).toEqual({ id: 'new', name: 'Ada' })
  })

  it('answers an endpoint with JSON and fills in path parameters', async () => {
    const created = await post('/api/users', '{"name":"Bo"}', {
      'Content-Type': 'application/json',
    })
    const found = await fetch('https://example.com/api/users/7')
    const missing = await fetch('https://example.com/api/users/missing')

    expect(await created.json()).toEqual({ id: expect.any(String), name: expect.any(String) })
    expect(await found.json()).toEqual({ id: '7', name: 'Ada' })
    expect(missing.status).toBe(404)
  })
})
