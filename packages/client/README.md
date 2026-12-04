# @astro-spec/client

> Generate a typed client for Astro Actions from an astro-spec OpenAPI document

[![npm](https://img.shields.io/npm/v/@astro-spec/client)](https://www.npmjs.com/package/@astro-spec/client)
[![CI](https://img.shields.io/github/actions/workflow/status/betterlib/astro-spec/ci.yml?branch=main)](https://github.com/betterlib/astro-spec/actions)
[![License](https://img.shields.io/github/license/betterlib/astro-spec)](https://github.com/betterlib/astro-spec/blob/main/LICENSE)
[![Node](https://img.shields.io/node/v/@astro-spec/client)](https://www.npmjs.com/package/@astro-spec/client)

Writes a TypeScript file with one function per action, typed from the OpenAPI document that [`@astro-spec/openapi`](../openapi#readme) serves. Use it to call your actions from another app, a script or a test, where `astro:actions` is not available.

The types come from [openapi-typescript](https://openapi-ts.dev). Results are decoded with [devalue](https://github.com/sveltejs/devalue) as Astro encodes them, so a date in a result is a `Date`.

## Install

```sh
npm install --save-dev @astro-spec/client
npm install devalue
```

The generated file imports only `devalue`, so `@astro-spec/client` stays a development dependency.

## Usage

Generate the client from a document file or from a running site:

```sh
npx astro-spec-client openapi.json --out src/api-client.ts
npx astro-spec-client http://localhost:4321/openapi.json --out src/api-client.ts
```

Then call the actions. Nested actions, such as `user.get`, become nested properties.

```ts
import { createClient } from './api-client'

const client = createClient({ baseUrl: 'https://example.com' })

const { data, error } = await client.user.get({ id: '1' })
if (error) {
  console.error(error.code, error.message)
} else {
  console.log(data.createdAt.getFullYear())
}

// Or throw on error, like Astro's orThrow.
const user = await client.user.get.orThrow({ id: '1' })
```

A form action (`accept: 'form'`) takes either `FormData` or an object, which is sent as form data the way a browser form would send it: `false`, `null` and `undefined` values are left out, arrays become repeated fields and dates become ISO strings.

Generate the client again whenever the actions change. You can run it in a `prebuild` script, or check in CI that the committed file is up to date.

## Options

`createClient` takes these options:

| Option | Default | Description |
| --- | --- | --- |
| `baseUrl` | `''` | Prepended to each action path, such as `https://example.com`. Leave it empty to call the current origin from a browser. |
| `headers` | none | Headers for every call, or a function that returns them before each call, for example to send a fresh token. |
| `fetch` | global `fetch` | The fetch implementation to use. |

The action paths, including Astro's `base` and `trailingSlash`, come from the document.

## Errors

When the action responds with an error, the call returns `{ data: undefined, error }`, and `orThrow` throws the same error. `error` is an `ActionClientError`:

| Property | Description |
| --- | --- |
| `status` | The HTTP status, such as `404`. |
| `code` | The action error code, such as `NOT_FOUND`, or `UNKNOWN` when the body has none. |
| `message` | The message the action threw. |
| `fields` | The messages for each invalid field, when the input did not match the schema. |
| `body` | The parsed JSON body, or the raw text when the body is not JSON. |

A network failure is not an action error: the call rejects with the error from `fetch`.

> [!NOTE]
>   
> Astro's `security.checkOrigin` rejects form submissions whose `Origin` header does not match the site. Browsers send it, but a server calling a form action has to add it, for example with `headers: { Origin: 'https://example.com' }`.

## API

`generateClient(document)` returns the source of the client for a parsed document, and `runClientCli(args)` runs the command with the given arguments. Both are exported from `@astro-spec/client`.

## License

[MIT](https://github.com/betterlib/astro-spec/blob/main/LICENSE)
