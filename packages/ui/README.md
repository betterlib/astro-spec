# @astro-spec/ui

> Serve an API reference page for Astro Actions with Scalar

Adds a [Scalar](https://scalar.com) API Reference page for the OpenAPI document that [`@astro-spec/openapi`](../openapi#readme) serves. You can read the actions and try them from the browser.

## Install

```sh
npm install @astro-spec/ui @astro-spec/openapi @astro-spec/core
```

## Usage

```ts
// astro.config.mjs
import astroSpec from '@astro-spec/openapi'
import astroSpecUi from '@astro-spec/ui'
import { defineConfig } from 'astro/config'

export default defineConfig({
  integrations: [astroSpec(), astroSpecUi()],
})
```

Run `astro dev` and open `/docs`.

## Options

| Option | Default | Description |
| --- | --- | --- |
| `path` | `'/docs'` | Where the page is served. |
| `specPath` | `'/openapi.json'` | The `path` option of `@astro-spec/openapi`. |
| `title` | `'API Reference'` | The page title. |
| `production` | `false` | Whether the built site serves the page: `false`, `'prerender'` or `'runtime'`, as in `@astro-spec/openapi`. Set the same value there, or the page has no document to load. |
| `scriptUrl` | Scalar 1.x on jsDelivr | The ES module that exports Scalar's `createApiReference`. Point it at a self-hosted copy if your site cannot load scripts from a CDN. |
| `configuration` | `{}` | Extra [Scalar configuration](https://scalar.com/products/api-references/configuration), such as `theme`. |

## License

[MIT](https://github.com/betterlib/astro-spec/blob/main/LICENSE)
