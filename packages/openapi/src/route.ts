import { runtime, server } from 'virtual:astro-spec/actions'
import options from 'virtual:astro-spec/openapi-options'
import { createActionSpecs } from '@astro-spec/core'
import type { APIRoute } from 'astro'
import { createOpenApiDocument } from './create-openapi-document'

export const GET: APIRoute = () =>
  Response.json(createOpenApiDocument(createActionSpecs(server, runtime), options))
