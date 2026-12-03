# astro-spec

> OpenAPI, docs, clients and mocks from the Zod schemas of your Astro Actions

[![CI](https://img.shields.io/github/actions/workflow/status/betterlib/astro-spec/ci.yml?branch=main)](https://github.com/betterlib/astro-spec/actions)
[![License](https://img.shields.io/github/license/betterlib/astro-spec)](./LICENSE)

astro-spec turns the Zod schemas of [Astro Actions](https://docs.astro.build/en/guides/actions/) into an OpenAPI document, so code outside Astro can call your actions safely. It supports Astro 4.15 to 7.x.

Start with [`@astro-spec/openapi`](./packages/openapi#readme).

## Packages

| Package | Description | Status |
| --- | --- | --- |
| [`@astro-spec/openapi`](./packages/openapi) | Generate and serve an OpenAPI 3.1 document | In development |
| [`@astro-spec/core`](./packages/core) | Collect actions and convert Zod schemas; `defineSpecAction` | In development |
| [`@astro-spec/ui`](./packages/ui) | API reference page with Scalar | Planned |
| [`@astro-spec/toolbar`](./packages/toolbar) | Try actions from the Astro Dev Toolbar | Planned |
| [`@astro-spec/client`](./packages/client) | Typed fetch client generated from the document | Planned |
| [`@astro-spec/endpoints`](./packages/endpoints) | Describe API routes with Zod | Planned |
| [`@astro-spec/mock`](./packages/mock) | MSW handlers and fake data | Planned |
| [`@astro-spec/diff`](./packages/diff) | Detect breaking changes between documents | Planned |

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

[MIT](./LICENSE)
