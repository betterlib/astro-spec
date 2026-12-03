import { runtime, server } from 'virtual:astro-spec/actions'
import { createActionSpecs } from '@astro-spec/core'
import type { APIRoute } from 'astro'

export const GET: APIRoute = () => Response.json({ actions: createActionSpecs(server, runtime) })
