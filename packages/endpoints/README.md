# @astro-spec/endpoints

> Describe Astro API routes with Zod and add them to the OpenAPI document

[![npm](https://img.shields.io/npm/v/@astro-spec/endpoints)](https://www.npmjs.com/package/@astro-spec/endpoints)
[![CI](https://img.shields.io/github/actions/workflow/status/betterlib/astro-spec/ci.yml?branch=main)](https://github.com/betterlib/astro-spec/actions)
[![License](https://img.shields.io/github/license/betterlib/astro-spec)](https://github.com/betterlib/astro-spec/blob/main/LICENSE)
[![Node](https://img.shields.io/node/v/@astro-spec/endpoints)](https://www.npmjs.com/package/@astro-spec/endpoints)

`defineEndpoint` checks the params, query string and body of an API route with Zod schemas before your handler runs, and adds the route to the document that [`@astro-spec/openapi`](../openapi#readme) serves, next to your actions.

## Install

```sh
npm install @astro-spec/endpoints @astro-spec/openapi
```

## Usage

Use `defineEndpoint` for the method exports of a script in `src/pages`:

```ts
// src/pages/api/users/[id].ts
import { defineEndpoint } from '@astro-spec/endpoints'
import { z } from 'astro/zod' // or 'astro:schema' on Astro 4

export const GET = defineEndpoint({
  summary: 'Get a user',
  tags: ['user'],
  params: z.object({ id: z.string() }),
  query: z.object({ fields: z.string().optional() }),
  output: z.object({ id: z.string(), name: z.string() }),
  errors: { 404: 'No user has this id.' },
  handler: async ({ params, query }, context) => {
    const user = await db.user.find(params.id)
    return user ?? new Response(null, { status: 404 })
  },
})

export const PATCH = defineEndpoint({
  params: z.object({ id: z.string() }),
  input: z.object({ name: z.string().min(1) }),
  handler: async ({ params, input }) => {
    await db.user.update(params.id, input)
  },
})
```

The first handler argument holds the parsed `params`, `query` and `input`, typed from the schemas. The second is Astro's usual `APIContext`.

The handler returns one of these:

- A value, sent as JSON with status 200.
- `undefined`, sent as an empty 204 response.
- A `Response`, sent as it is. Use it for errors and for any other status or format.

The path in the document comes from the file: `src/pages/api/users/[id].ts` becomes `/api/users/{id}`, with Astro's `base` and `trailingSlash` applied. Handlers written without `defineEndpoint` are left out of the document.

## Options

| Option | Description |
| --- | --- |
| `params` | A schema for the route parameters, such as `id` in `[id].ts`. They arrive as strings, so use `z.coerce.number()` for numbers. |
| `query` | A schema for the query string. A key that appears once arrives as a string and a repeated key as an array of strings. |
| `input` | A schema for the request body. |
| `accept` | `'json'` (the default) reads the body as JSON; `'form'` reads it as form data, with repeated fields as arrays. |
| `output` | A schema for the value the handler returns. It types the handler and documents the 200 response, but the value is not checked. |
| `errors` | The error statuses the handler can respond with, each with a description, such as `{ 404: 'No user has this id.' }`. |
| `summary`, `description`, `tags`, `deprecated` | Documentation for the operation. |
| `operationId` | Defaults to the method and path, such as `GET /api/users/{id}`. |

## Invalid input

When the params, query or body do not match their schema, or the body is not valid JSON, the endpoint answers 400 without running the handler:

```json
{
  "type": "EndpointInputError",
  "in": "body",
  "issues": [{ "path": ["name"], "message": "Too small: expected string to have >=1 characters" }],
  "fields": { "name": ["Too small: expected string to have >=1 characters"] }
}
```

`in` is `params`, `query` or `body`. The document describes this body as the `EndpointInputError` schema.

## License

[MIT](https://github.com/betterlib/astro-spec/blob/main/LICENSE)
