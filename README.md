# astro-spec

> OpenAPI, docs, clients and mocks from the Zod schemas of your Astro Actions

[![npm](https://img.shields.io/npm/v/astro-spec)](https://www.npmjs.com/package/astro-spec)
[![CI](https://img.shields.io/github/actions/workflow/status/betterlib/astro-spec/ci.yml?branch=main)](https://github.com/betterlib/astro-spec/actions)
[![License](https://img.shields.io/github/license/betterlib/astro-spec)](./LICENSE)
[![Node](https://img.shields.io/node/v/astro-spec)](https://www.npmjs.com/package/astro-spec)

astro-spec turns the Zod schemas of [Astro Actions](https://docs.astro.build/en/guides/actions/) and API routes into an OpenAPI document, so code outside Astro can call them safely. It supports Astro 4.15 to 7.x on Node.js 22.12 or newer.

Start with [`@astro-spec/openapi`](./packages/openapi#readme):

```ts
// astro.config.mjs
import astroSpec from '@astro-spec/openapi'
import astroSpecUi from '@astro-spec/ui'
import { defineConfig } from 'astro/config'

export default defineConfig({
  integrations: [astroSpec({ outputFile: 'openapi.json' }), astroSpecUi()],
})
```

Run `astro dev`, then open `/openapi.json` for the document and `/docs` for the API reference. Your actions need no changes.

## Packages

| Package | Description |
| --- | --- |
| [`@astro-spec/openapi`](./packages/openapi) | Generate and serve an OpenAPI 3.1 document for your actions and API routes, with `defineSpecAction` to document results and errors. |
| [`@astro-spec/ui`](./packages/ui) | An API reference page with Scalar. |
| [`@astro-spec/toolbar`](./packages/toolbar) | Try actions from the Astro Dev Toolbar. |
| [`@astro-spec/endpoints`](./packages/endpoints) | `defineEndpoint` to check API routes with Zod and add them to the document. |
| [`@astro-spec/client`](./packages/client) | Generate a typed client for your actions. |
| [`@astro-spec/mock`](./packages/mock) | MSW handlers that answer with data generated from the document. |
| [`@astro-spec/diff`](./packages/diff) | Fail CI when a change breaks clients of the document. |
| [`astro-spec`](./packages/astro-spec) | The `astro-spec client` and `astro-spec diff` commands in one package. |

All packages share one version. Install the same version of each.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

[MIT](./LICENSE)
