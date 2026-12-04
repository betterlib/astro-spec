# Contributing

Thanks for your interest in improving astro-spec! This guide gets you set up and explains how the repository is put together. If anything here is unclear, opening an issue to ask is welcome.

## Getting set up

Use Node.js 22.12 or newer and pnpm (the version is pinned in `packageManager`; `corepack enable` picks it up). Then install the dependencies:

```sh
pnpm install
```

## Layout

- `packages/*`: the published `@astro-spec/*` packages. Only `core` touches Astro internals; the others build on its `ActionSpec` list or on the generated OpenAPI document.
- `playgrounds/astro-4` to `astro-7`: one private Astro project per supported major, all using the actions in `playgrounds/shared`. Building one writes its `openapi.json`, which is committed as a snapshot.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm run build` | Build every package with tsdown |
| `pnpm run test` | Run every package's tests with Vitest (`pnpm run test:watch` to keep them running) |
| `pnpm run typecheck` | Type-check every package with `tsc --noEmit` |
| `pnpm run check` | Lint, format and organize imports, writing the fixes (Biome) |
| `pnpm run ci` | The same checks without writing (use `pnpm run ci`, not `pnpm ci`) |
| `pnpm --filter ./playgrounds/astro-7 run build` | Build a playground and update its `openapi.json` |

Before opening a pull request, make sure the full set passes:

```sh
pnpm run ci && pnpm run typecheck && pnpm run test && pnpm run build
```

If your change affects the generated document, build all four playgrounds and commit their `openapi.json`. CI fails when a playground's document differs from the committed one.

## Conventions

- Formatting and linting is Biome (`biome.json`): single quotes, no semicolons, trailing commas, 100-column width. Running `pnpm run check` before you commit handles all of it.
- Tests live next to the code as `*.test.ts`.
- Comments and docs are in English and kept brief.
- Type-only imports use `import type` (`verbatimModuleSyntax` is on).
- Packages ship ESM only.
- Detect Astro and Zod features at runtime instead of comparing version numbers.

## Pull requests

Keep each change focused and add tests for any new behaviour. If the change affects a published package, add a changeset with `pnpm changeset` and describe the change for the changelog.

## Releasing (maintainers)

Versions come from the pending [Changesets](https://github.com/changesets/changesets), and releases run only by hand. Run the `release` workflow from the Actions tab on the branch to release, usually `main`. It applies the changesets, runs the checks, then commits the new versions and changelogs to that branch with a tag per package, such as `@astro-spec/openapi@1.2.0`. Finally it publishes the changed packages to npm through trusted publishing and creates a GitHub Release for each tag. Set the optional `dist_tag` input to publish under another npm dist-tag.

If a run fails after the push, run the workflow again: it skips the versions that are already on npm and the releases that already exist.

Trusted publishing needs each package to exist on npm first. Publish a new package once by hand, then configure its trusted publisher on npmjs.com under **Settings → Trusted publishing → GitHub Actions**, with the workflow file `release.yml`.

For prereleases, run `pnpm changeset pre enter beta`, commit, and release as usual; `pnpm changeset pre exit` ends the series.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](./LICENSE).
