# @astro-spec/diff

> Detect breaking changes between two OpenAPI documents, such as those astro-spec writes

[![npm](https://img.shields.io/npm/v/@astro-spec/diff)](https://www.npmjs.com/package/@astro-spec/diff)
[![CI](https://img.shields.io/github/actions/workflow/status/betterlib/astro-spec/ci.yml?branch=main)](https://github.com/betterlib/astro-spec/actions)
[![License](https://img.shields.io/github/license/betterlib/astro-spec)](https://github.com/betterlib/astro-spec/blob/main/LICENSE)
[![Node](https://img.shields.io/node/v/@astro-spec/diff)](https://www.npmjs.com/package/@astro-spec/diff)

Compares the OpenAPI document of your actions and endpoints before and after a change, and fails when the change can break a client written against the old one. Run it in CI next to the document that [`@astro-spec/openapi`](../openapi#readme) writes with `outputFile`.

## Install

```sh
npm install --save-dev @astro-spec/diff
```

## Usage

```sh
npx astro-spec-diff old.json openapi.json
```

```text
BREAKING  POST /_actions/user.get  request body (application/json).tenant: Is now required.
BREAKING  POST /_actions/user.get  response 200 (application/json+devalue).createdAt: Is no longer always present.
info      GET /api/users/{id}: The operation was added.

2 breaking changes.
```

Each document can be a file or a URL. Add `--json` to print the changes as JSON.

The command exits with status 0 when nothing breaks, 1 when something does, and 2 when the arguments are wrong or a document cannot be read.

## What counts as breaking

A change is breaking when a client written against the old document can fail against the new one. Requests and responses are checked in opposite directions: a request must still accept everything it accepted, and a successful response must not hold anything it never held.

| Where | Breaking | Not breaking |
| --- | --- | --- |
| Operations | An operation is removed. | An operation is added or deprecated. |
| Request body and parameters | A property or parameter becomes required, a type or enum value is no longer accepted, a media type is removed, or a property is removed from an object that allows no other properties. | An optional property or parameter is added, or a type is widened. |
| Successful responses | A required property is removed or becomes optional, a type is widened (for example, it can now be `null`), or an enum value is added. | A property is added, or a type is narrowed. |

The comparison covers types, enum and `const` values, object properties and their `required` lists, and array items, with local `$ref`s followed. Error responses and keywords such as string lengths are not compared.

## In GitHub Actions

Commit the document with `outputFile`, then compare it with the one on the base branch in pull requests:

```yaml
name: API
on: pull_request

jobs:
  breaking-changes:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0
      - uses: actions/setup-node@v7
        with:
          node-version: 24
      - run: npm ci
      - run: npm run build
      - run: git show origin/${{ github.base_ref }}:openapi.json > base-openapi.json
      - run: npx astro-spec-diff base-openapi.json openapi.json
```

`npm run build` writes `openapi.json` from the code in the pull request, so the comparison holds even if the committed file was not regenerated.

## API

`diffDocuments(before, after)` returns the changes as `{ operation, location, message, breaking }` objects, breaking ones first. `runDiffCli(args)` runs the command and resolves to `true` when something breaks. Both are exported from `@astro-spec/diff`.

## License

[MIT](https://github.com/betterlib/astro-spec/blob/main/LICENSE)
