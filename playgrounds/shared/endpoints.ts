import { defineEndpoint } from '@astro-spec/endpoints'
import { z } from 'astro/zod'

const user = z.object({ id: z.string(), name: z.string() })

export const getUser = defineEndpoint({
  summary: 'Get a user over REST',
  tags: ['user'],
  params: z.object({ id: z.string() }),
  query: z.object({ fields: z.string().optional() }),
  output: user,
  errors: { 404: 'No user has this id.' },
  handler: ({ params }) =>
    params.id === '1' ? { id: '1', name: 'Ada' } : new Response(null, { status: 404 }),
})

export const createUser = defineEndpoint({
  summary: 'Create a user over REST',
  tags: ['user'],
  input: z.object({ name: z.string().min(1) }),
  output: user,
  handler: ({ input }) => ({ id: '2', name: input.name }),
})
