# @astro-spec/openapi

> Generate and serve an OpenAPI 3.1 document for Astro Actions and API routes

[![npm](https://img.shields.io/npm/v/@astro-spec/openapi)](https://www.npmjs.com/package/@astro-spec/openapi)
[![CI](https://img.shields.io/github/actions/workflow/status/betterlib/astro-spec/ci.yml?branch=main)](https://github.com/betterlib/astro-spec/actions)
[![License](https://img.shields.io/github/license/betterlib/astro-spec)](https://github.com/betterlib/astro-spec/blob/main/LICENSE)
[![Node](https://img.shields.io/node/v/@astro-spec/openapi)](https://www.npmjs.com/package/@astro-spec/openapi)

Describe your [Astro Actions](https://docs.astro.build/en/guides/actions/) with OpenAPI, so mobile apps, other frontends and external services can call them. The Zod schemas you already wrote are the source of truth.

Supports Astro 4.15 to 7.x and Node.js 22.12 or newer.

## Install

```sh
npm install @astro-spec/openapi
```

## Usage

```ts
// astro.config.mjs
import astroSpec from '@astro-spec/openapi'
import { defineConfig } from 'astro/config'

export default defineConfig({
  integrations: [
    astroSpec({
      info: { title: 'My API', version: '1.0.0' },
      exclude: ['internal.*'],
    }),
  ],
})
```

Run `astro dev` and open `/openapi.json`.

Every action is a `POST` operation on `/_actions/<name>`. Its input schema, `accept` type, tag and errors are filled in from your code. Actions defined with plain `defineAction` get their input schema too; nothing in `src/actions` needs to change.

To document the result type and add a summary, wrap the action with `defineSpecAction` from `@astro-spec/openapi/actions`. It takes the documentation first and then the usual `defineAction` options:

```ts
// src/actions/index.ts
import { defineSpecAction } from '@astro-spec/openapi/actions'
import { ActionError } from 'astro:actions'
import { z } from 'astro/zod' // or 'astro:schema' on Astro 4

export const server = {
  user: {
    get: defineSpecAction({
      summary: 'Get a user by id',
      output: z.object({ id: z.string(), name: z.string() }),
      errors: ['NOT_FOUND'],
    })({
      input: z.object({ id: z.string() }),
      handler: async ({ id }) => {
        const user = await db.user.find(id)
        if (!user) throw new ActionError({ code: 'NOT_FOUND' })
        return user
      },
    }),
  },
}
```

Besides `summary`, `output` and `errors`, it takes `description` (Markdown), `deprecated` and `tags`. The output schema is documentation only: it is not checked against what the handler returns. Import it from `@astro-spec/openapi/actions`, not the package root: that entry has no Node.js dependencies, so actions still run on runtimes such as Cloudflare Workers.

API routes written with `defineEndpoint` from [`@astro-spec/endpoints`](../endpoints#readme) are added to the same document, after the actions.

## Options

| Option | Default | Description |
| --- | --- | --- |
| `path` | `'/openapi.json'` | Where the document is served. |
| `info` | `{ title: 'API', version: '1.0.0' }` | The OpenAPI `info` object. |
| `servers` | — | The OpenAPI `servers` array. |
| `exclude` | `[]` | Action names and endpoint paths to leave out. `*` matches any characters, so `internal.*` excludes every action under `internal` and `/api/internal/*` every endpoint under that path. |
| `production` | `false` | Whether the built site serves the document: `false`, `'prerender'` (a static file written at build time) or `'runtime'` (generated per request; needs an adapter). `astro dev` always serves it. |
| `outputFile` | — | A path relative to the project root to write the document to on `astro build`, for example to commit it or compare it in CI. It is written outside `dist`, so it is not deployed. In `astro dev`, `path` still serves the live document, even when this file sits at the same path in the project root. |

## Calling actions from outside Astro

- Send JSON for actions with the default `accept: 'json'`, and `multipart/form-data` or `application/x-www-form-urlencoded` for `accept: 'form'`.
- Successful responses are serialized with [devalue](https://github.com/sveltejs/devalue) and use the `application/json+devalue` media type, so dates, sets and maps survive the trip. Decode them with `devalue.parse`. The schema in the document describes the decoded value.
- Errors are plain JSON, described by the `ActionError` and `ActionInputError` schemas.
- Astro 5 and 6 reject form submissions without a matching `Origin` header unless `security.checkOrigin` is turned off.

## License

[MIT](https://github.com/betterlib/astro-spec/blob/main/LICENSE)
