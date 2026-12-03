import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import { type ActionMetadata, attachActionMetadata } from './action-metadata'
import { type AstroRuntime, createActionSpecs } from './create-action-specs'
import type { Zod4ToJsonSchema } from './to-json-schema'

const runtime: AstroRuntime = {
  zod4ToJsonSchema: z.toJSONSchema as unknown as Zod4ToJsonSchema,
  codeToStatus: (code) => ({ NOT_FOUND: 404, FORBIDDEN: 403 })[code] ?? 500,
}

const fakeAction = (metadata?: ActionMetadata) => {
  const action = Object.assign(async () => ({}), { orThrow: async () => ({}) })
  return metadata ? attachActionMetadata(action, metadata) : action
}

describe('createActionSpecs', () => {
  it('describes an action with metadata', () => {
    const server = {
      user: {
        get: fakeAction({
          accept: 'form',
          input: z.object({ id: z.string() }),
          output: z.object({ name: z.string() }),
          summary: 'Get a user',
          description: 'Looks up one user.',
          deprecated: true,
          tags: ['people'],
          errors: ['NOT_FOUND', 'FORBIDDEN'],
        }),
      },
    }

    expect(createActionSpecs(server, runtime)).toEqual([
      {
        name: 'user.get',
        accept: 'form',
        input: expect.objectContaining({ properties: { id: { type: 'string' } } }),
        output: expect.objectContaining({ properties: { name: { type: 'string' } } }),
        summary: 'Get a user',
        description: 'Looks up one user.',
        deprecated: true,
        tags: ['people'],
        errors: [
          { code: 'NOT_FOUND', status: 404 },
          { code: 'FORBIDDEN', status: 403 },
        ],
      },
    ])
  })

  it('lists an action without metadata by name, accepting JSON with no schemas', () => {
    expect(createActionSpecs({ ping: fakeAction() }, runtime)).toEqual([
      {
        name: 'ping',
        accept: 'json',
        input: undefined,
        output: undefined,
        summary: undefined,
        description: undefined,
        deprecated: false,
        tags: undefined,
        errors: [],
      },
    ])
  })
})
