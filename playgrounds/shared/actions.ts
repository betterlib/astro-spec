import { ActionError, defineAction } from 'astro:actions'
import { defineSpecAction } from '@astro-spec/openapi/actions'
import { z } from 'astro/zod'

const users = new Map([['1', { id: '1', name: 'Ada', createdAt: new Date(0) }]])

export const server = {
  ping: defineAction({
    handler: () => 'pong',
  }),
  user: {
    get: defineSpecAction({
      summary: 'Get a user by id',
      output: z.object({ id: z.string(), name: z.string(), createdAt: z.date() }),
      errors: ['NOT_FOUND'],
    })({
      input: z.object({ id: z.string() }),
      handler: ({ id }) => {
        const user = users.get(id)
        if (!user) {
          throw new ActionError({ code: 'NOT_FOUND', message: `User ${id} not found` })
        }
        return user
      },
    }),
    create: defineAction({
      accept: 'form',
      input: z.object({ name: z.string().min(1), age: z.number().int().optional() }),
      handler: ({ name, age }) => ({
        id: String(users.size + 1),
        name,
        age,
        tags: new Set(['new']),
      }),
    }),
  },
  internal: {
    reset: defineAction({
      handler: () => users.clear(),
    }),
  },
}
