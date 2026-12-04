import { readEndpointMetadata } from '@astro-spec/core/endpoints'
import type { APIContext } from 'astro'
import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import * as z from 'zod'
import { defineEndpoint } from './define-endpoint'

const call = (
  route: ReturnType<typeof defineEndpoint>,
  {
    params = {},
    url = 'https://example.com/api',
    init,
  }: { params?: object; url?: string; init?: RequestInit },
) => route({ params, request: new Request(url, init) } as unknown as APIContext)

describe('defineEndpoint', () => {
  it('passes the parsed params, query and body to the handler and sends its result as JSON', async () => {
    const handler = vi.fn(() => ({ ok: true }))
    const route = defineEndpoint({
      params: z.object({ id: z.coerce.number() }),
      query: z.object({ tag: z.array(z.string()), sort: z.string() }),
      input: z.object({ name: z.string() }),
      handler,
    })

    const response = await call(route, {
      params: { id: '7' },
      url: 'https://example.com/api?tag=a&tag=b&sort=name',
      init: { method: 'POST', body: JSON.stringify({ name: 'Ada' }) },
    })

    expect(handler).toHaveBeenCalledWith(
      { params: { id: 7 }, query: { tag: ['a', 'b'], sort: 'name' }, input: { name: 'Ada' } },
      expect.anything(),
    )
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true })
  })

  it('answers 400 with the invalid fields and does not run the handler', async () => {
    const handler = vi.fn(() => ({}))
    const route = defineEndpoint({ query: z.object({ page: z.coerce.number().int() }), handler })

    const response = await call(route, { url: 'https://example.com/api?page=x' })

    expect(handler).not.toHaveBeenCalled()
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({
      type: 'EndpointInputError',
      in: 'query',
      fields: { page: [expect.any(String)] },
    })
  })

  it('answers 400 when the body is not JSON', async () => {
    const route = defineEndpoint({ input: z.object({}), handler: () => ({}) })

    const response = await call(route, { init: { method: 'POST', body: '{' } })

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ in: 'body', fields: {} })
  })

  it('reads form data when accept is form', async () => {
    const handler = vi.fn((_data: unknown) => undefined)
    const route = defineEndpoint({
      accept: 'form',
      input: z.object({ name: z.string(), tags: z.array(z.string()) }),
      handler,
    })
    const body = new FormData()
    body.append('name', 'Ada')
    body.append('tags', 'a')
    body.append('tags', 'b')

    await call(route, { init: { method: 'POST', body } })

    expect(handler.mock.calls[0]?.[0]).toMatchObject({ input: { name: 'Ada', tags: ['a', 'b'] } })
  })

  it('answers 400 when accept is form and the body is not form data', async () => {
    const handler = vi.fn(() => ({}))
    const route = defineEndpoint({ accept: 'form', input: z.object({}), handler })

    const response = await call(route, {
      init: {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Ada' }),
      },
    })

    expect(handler).not.toHaveBeenCalled()
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ type: 'EndpointInputError', in: 'body' })
  })

  it('answers 204 when the handler returns nothing and sends a returned Response as it is', async () => {
    const empty = defineEndpoint({ handler: () => undefined })
    const notFound = defineEndpoint({ handler: () => new Response('gone', { status: 410 }) })

    expect((await call(empty, {})).status).toBe(204)
    const response = await call(notFound, {})
    expect([response.status, await response.text()]).toEqual([410, 'gone'])
  })

  it('records its schemas and documentation for the OpenAPI document', () => {
    const params = z.object({ id: z.string() })
    const output = z.object({ name: z.string() })
    const route = defineEndpoint({
      summary: 'Get a user',
      tags: ['users'],
      errors: { 404: 'No such user' },
      params,
      output,
      handler: () => ({ name: 'Ada' }),
    })

    expect(readEndpointMetadata(route)).toEqual({
      summary: 'Get a user',
      tags: ['users'],
      errors: { 404: 'No such user' },
      accept: 'json',
      params,
      query: undefined,
      input: undefined,
      output,
    })
  })

  it('types the handler from the schemas', () => {
    defineEndpoint({
      params: z.object({ id: z.coerce.number() }),
      output: z.object({ name: z.string() }),
      handler: ({ params, query, input }) => {
        expectTypeOf(params).toEqualTypeOf<{ id: number }>()
        expectTypeOf(query).toBeUndefined()
        expectTypeOf(input).toBeUndefined()
        return { name: 'Ada' }
      },
    })
    defineEndpoint({
      output: z.object({ name: z.string() }),
      // @ts-expect-error the result does not match the output schema.
      handler: () => ({ name: 1 }),
    })
  })
})
