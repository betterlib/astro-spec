# @astro-spec/mock

> Mock astro-spec actions and endpoints with MSW, using data generated from the OpenAPI document

[![npm](https://img.shields.io/npm/v/@astro-spec/mock)](https://www.npmjs.com/package/@astro-spec/mock)
[![CI](https://img.shields.io/github/actions/workflow/status/betterlib/astro-spec/ci.yml?branch=main)](https://github.com/betterlib/astro-spec/actions)
[![License](https://img.shields.io/github/license/betterlib/astro-spec)](https://github.com/betterlib/astro-spec/blob/main/LICENSE)
[![Node](https://img.shields.io/node/v/@astro-spec/mock)](https://www.npmjs.com/package/@astro-spec/mock)

Creates [MSW](https://mswjs.io) handlers for every action and endpoint in the document that [`@astro-spec/openapi`](../openapi#readme) writes. Use them to build a frontend before the backend is ready, or to test code that calls your actions without running Astro.

Each handler answers with data generated from the operation's success schema. The data is the same on every run, so it works in snapshots. Responses are encoded the way Astro encodes them: devalue for actions, so a `date-time` arrives as a `Date`, and JSON for endpoints.

## Install

```sh
npm install --save-dev @astro-spec/mock msw
```

Works with MSW 2 and 3.

## Usage

Write the document with `outputFile: 'openapi.json'` in `@astro-spec/openapi`, then pass it to `createMockHandlers`:

```ts
// test/setup.ts
import { createMockHandlers } from '@astro-spec/mock'
import { setupServer } from 'msw/node'
import document from '../openapi.json'

export const server = setupServer(...createMockHandlers(document))
```

In the browser, use `setupWorker` from `msw/browser` the same way.

To answer an operation yourself, pass `overrides`, keyed by operation id: the action name, such as `user.get`, or the method and path of an endpoint, such as `GET /api/users/{id}`.

```ts
import { HttpResponse } from 'msw'

createMockHandlers(document, {
  overrides: {
    'user.get': ({ input }) => ({ id: (input as { id: string }).id, name: 'Ada', createdAt: new Date() }),
    'GET /api/users/{id}': ({ params }) =>
      params.id === 'missing' ? new HttpResponse(null, { status: 404 }) : { id: params.id, name: 'Ada' },
  },
})
```

An override receives the `request`, the path `params` and the parsed JSON or form body as `input`. It returns the value to send, which is encoded like the real response, or a `Response` to send as it is.

## Options

| Option | Default | Description |
| --- | --- | --- |
| `baseUrl` | `'*'` | Put in front of each path. The default matches any origin; set it, such as `https://example.com`, to mock one origin only. |
| `overrides` | `{}` | Responses to use instead of generated data, by operation id. |

## Generated data

Every property of an object is filled in, arrays get two items or `minItems`, and numbers stay within `minimum` and `maximum`. `const`, `enum` and `default` values are used when present, and strings follow their `format`: `date-time`, `date`, `email`, `uri` and `uuid`. An action whose output schema allows anything answers 204 with no body, like an action that returns nothing.

`fakeValue(schema, options)` makes a single value from a JSON Schema, for use outside MSW.

## License

[MIT](https://github.com/betterlib/astro-spec/blob/main/LICENSE)
