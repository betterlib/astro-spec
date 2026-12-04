# @astro-spec/toolbar

> Try Astro Actions from the Astro Dev Toolbar

[![npm](https://img.shields.io/npm/v/@astro-spec/toolbar)](https://www.npmjs.com/package/@astro-spec/toolbar)
[![CI](https://img.shields.io/github/actions/workflow/status/betterlib/astro-spec/ci.yml?branch=main)](https://github.com/betterlib/astro-spec/actions)
[![License](https://img.shields.io/github/license/betterlib/astro-spec)](https://github.com/betterlib/astro-spec/blob/main/LICENSE)
[![Node](https://img.shields.io/node/v/@astro-spec/toolbar)](https://www.npmjs.com/package/@astro-spec/toolbar)

Adds an Actions app to the [Astro Dev Toolbar](https://docs.astro.build/en/guides/dev-toolbar/). It lists the actions in `src/actions`, builds a form from each action's input schema, calls the action and shows the response. Successful results are decoded from devalue, so dates, maps and sets show up as such.

It only runs in `astro dev` and adds nothing to the built site.

## Install

```sh
npm install --save-dev @astro-spec/toolbar
```

## Usage

```ts
// astro.config.mjs
import astroSpecToolbar from '@astro-spec/toolbar'
import { defineConfig } from 'astro/config'

export default defineConfig({
  integrations: [astroSpecToolbar()],
})
```

Run `astro dev`, open any page and select the Actions icon in the toolbar.

Each property of an object schema gets its own control: a text box, a select for enums, a number box or a checkbox. Arrays, nested objects and schemas that are not objects are entered as JSON. A form action (`accept: 'form'`) is sent as form data, the same way a browser form would send it.

The app reads the input schemas the same way [`@astro-spec/openapi`](../openapi#readme) does, so actions written with plain `defineAction` work without changes. Actions written with `defineSpecAction` from [`@astro-spec/openapi/actions`](../openapi#readme) also show their summary and description.

## License

[MIT](https://github.com/betterlib/astro-spec/blob/main/LICENSE)
