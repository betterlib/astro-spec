# astro-spec

> Command line tools for astro-spec

[![npm](https://img.shields.io/npm/v/astro-spec)](https://www.npmjs.com/package/astro-spec)
[![CI](https://img.shields.io/github/actions/workflow/status/betterlib/astro-spec/ci.yml?branch=main)](https://github.com/betterlib/astro-spec/actions)
[![License](https://img.shields.io/github/license/betterlib/astro-spec)](https://github.com/betterlib/astro-spec/blob/main/LICENSE)
[![Node](https://img.shields.io/node/v/astro-spec)](https://www.npmjs.com/package/astro-spec)

One command for the tools of [astro-spec](https://github.com/betterlib/astro-spec), which turns the Zod schemas of your Astro Actions into an OpenAPI document.

```sh
npm install --save-dev astro-spec
```

| Command | Does the same as | Description |
| --- | --- | --- |
| `astro-spec client openapi.json --out src/api-client.ts` | [`astro-spec-client`](../client#readme) | Generate a typed client for your actions. |
| `astro-spec diff old.json openapi.json` | [`astro-spec-diff`](../diff#readme) | Exit with status 1 when the new document breaks clients of the old one. |

Run `astro-spec COMMAND --help` for the options of a command.

To serve the document itself, add the [`@astro-spec/openapi`](../openapi#readme) integration to your Astro config.

## License

[MIT](https://github.com/betterlib/astro-spec/blob/main/LICENSE)
