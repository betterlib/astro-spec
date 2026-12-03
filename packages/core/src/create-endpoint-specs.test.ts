import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import { createEndpointSpecs } from './create-endpoint-specs'
import { attachEndpointMetadata } from './endpoint-metadata'
import type { Zod4ToJsonSchema } from './to-json-schema'

const runtime = { zod4ToJsonSchema: z.toJSONSchema as unknown as Zod4ToJsonSchema }
// A fresh function each time: attaching metadata changes the function it is given.
const handler = () => () => new Response()

describe('createEndpointSpecs', () => {
  it('describes each handler made with defineEndpoint, by method', () => {
    const pages = [
      {
        path: '/api/users/{id}',
        module: {
          GET: attachEndpointMetadata(handler(), {
            summary: 'Get a user',
            params: z.object({ id: z.string() }),
            query: z.object({ fields: z.string().optional() }),
            output: z.object({ createdAt: z.date() }),
            errors: { 404: 'No such user' },
          }),
          DELETE: attachEndpointMetadata(handler(), {
            operationId: 'deleteUser',
            deprecated: true,
          }),
          prerender: false,
        },
      },
    ]

    expect(createEndpointSpecs(pages, runtime)).toEqual([
      {
        method: 'GET',
        path: '/api/users/{id}',
        operationId: 'GET /api/users/{id}',
        summary: 'Get a user',
        description: undefined,
        deprecated: false,
        tags: undefined,
        accept: 'json',
        params: expect.objectContaining({ properties: { id: { type: 'string' } } }),
        query: expect.objectContaining({ properties: { fields: { type: 'string' } } }),
        input: undefined,
        output: expect.objectContaining({
          properties: { createdAt: { type: 'string', format: 'date-time' } },
        }),
        errors: [{ status: 404, description: 'No such user' }],
      },
      expect.objectContaining({ method: 'DELETE', operationId: 'deleteUser', deprecated: true }),
    ])
  })

  it('leaves out handlers without metadata', () => {
    const pages = [{ path: '/api/health', module: { GET: handler(), POST: undefined } }]

    expect(createEndpointSpecs(pages, runtime)).toEqual([])
  })
})
