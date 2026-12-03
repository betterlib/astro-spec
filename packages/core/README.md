# @astro-spec/core

> Collect Astro Actions and convert their Zod schemas to JSON Schema

The shared base of the astro-spec packages. Most projects only need `defineSpecAction` from here; see [`@astro-spec/openapi`](../openapi#readme) for how to set things up.

## `defineSpecAction`

Documents an action and returns Astro's own `defineAction`, so the action is typed and behaves exactly as without astro-spec.

```ts
import { defineSpecAction } from '@astro-spec/core'
import { z } from 'astro/zod'

export const server = {
  getUser: defineSpecAction({
    summary: 'Get a user by id',
    description: 'Longer Markdown text.',
    output: z.object({ id: z.string(), name: z.string() }),
    errors: ['NOT_FOUND'],
    deprecated: false,
    tags: ['users'],
  })({
    input: z.object({ id: z.string() }),
    handler: async ({ id }) => db.user.find(id),
  }),
}
```

The output schema is documentation only: it is not checked against what the handler returns.

## For integration authors

- `@astro-spec/core/vite` exports `astroSpecVitePlugin`. It provides `virtual:astro-spec/actions` and records the input schema of actions made with plain `defineAction`.
- `createActionSpecs(server, runtime)` describes every action, with Zod 3 and Zod 4 schemas converted to JSON Schema.

## License

[MIT](https://github.com/betterlib/astro-spec/blob/main/LICENSE)
