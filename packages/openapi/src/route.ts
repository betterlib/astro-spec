import { runtime, server } from 'virtual:astro-spec/actions'
import { modules, pagesDirectory } from 'virtual:astro-spec/endpoints'
import options from 'virtual:astro-spec/openapi-options'
import { collectPages, createActionSpecs, createEndpointSpecs } from '@astro-spec/core'
import type { APIRoute } from 'astro'
import { createOpenApiDocument } from './create-openapi-document'

export const GET: APIRoute = () =>
  Response.json(
    createOpenApiDocument(
      createActionSpecs(server, runtime),
      options,
      createEndpointSpecs(collectPages(modules, pagesDirectory), runtime),
    ),
  )
