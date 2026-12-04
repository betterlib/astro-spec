# @astro-spec/core

The shared base of the astro-spec packages. It is private: `@astro-spec/openapi`, `@astro-spec/toolbar` and `@astro-spec/endpoints` bundle it when they are built, so it is never installed on its own. Users import `defineSpecAction` from [`@astro-spec/openapi/actions`](../openapi#readme).

Only this package touches Astro internals.

- `defineSpecAction` attaches documentation to an action and returns Astro's own `defineAction`.
- `@astro-spec/core/vite` exports `astroSpecVitePlugin`. It provides `virtual:astro-spec/actions` and `virtual:astro-spec/endpoints`, and records the input schema of actions made with plain `defineAction`.
- `createActionSpecs(server, runtime)` describes every action, with Zod 3 and Zod 4 schemas converted to JSON Schema.
- `collectPages(modules, pagesDirectory)` and `createEndpointSpecs(pages, runtime)` describe the API routes made with `defineEndpoint` from `@astro-spec/endpoints`.
- `@astro-spec/core/endpoints` exports the endpoint metadata helpers without importing `astro:actions`, so it also loads outside Vite.

Metadata travels between the bundled copies under `Symbol.for` keys, so an action documented through one package's copy is read by another's.
