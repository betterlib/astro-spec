# Contributing

Thanks for your interest in improving astro-spec! This guide gets you set up and explains how the repository is put together. If anything here is unclear, opening an issue to ask is welcome.

## Getting set up

Use Node.js 22.12 or newer and pnpm (the version is pinned in `packageManager`; `corepack enable` picks it up). Then install the dependencies:

```sh
pnpm install
```

## Layout

- `packages/*`: the `@astro-spec/*` packages and the `astro-spec` command. Only `core` touches Astro internals; the others build on its `ActionSpec` list or on the generated OpenAPI document. `core` is private: openapi, toolbar and endpoints bundle it, and openapi re-exports `defineSpecAction` from `@astro-spec/openapi/actions`.
- `playgrounds/astro-4` to `astro-7`: one private Astro project per supported major, all using the actions in `playgrounds/shared`. Building one writes its `openapi.json`, which is committed as a snapshot.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm run build` | Build every package with tsdown |
| `pnpm run test` | Run every package's tests with Vitest (`pnpm run test:watch` to keep them running) |
| `pnpm run typecheck` | Type-check every package with `tsc --noEmit` |
| `pnpm run test:scripts` | Test the release scripts with `node --test` |
| `pnpm run check` | Lint, format and organize imports, writing the fixes (Biome) |
| `pnpm run ci` | The same checks without writing (use `pnpm run ci`, not `pnpm ci`) |
| `pnpm --filter ./playgrounds/astro-7 run build` | Build a playground and update its `openapi.json` |

Before opening a pull request, make sure the full set passes:

```sh
pnpm run ci && pnpm run build && pnpm run typecheck && pnpm run test && pnpm run test:scripts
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

Keep each change focused and add tests for any new behaviour. The pull request title ends up in the release notes, so describe the change for users there.

## Releasing (maintainers)

All packages are always released together with the same version. Run the `release` workflow from the Actions tab, usually on `main`. Pass a bump (`patch`, `minor`, `major`, `prerelease`) or an explicit version such as `1.2.0` or `v1.2.0-rc.0`. A `minor` bump with `preid=rc` starts the next minor prerelease at `rc.0`. An abbreviated version such as `1.2.0-rc` picks the next number in that series.

The workflow sets the selected version in every package.json, checks and builds, pushes the version commit and tag together to the branch it runs on, publishes every package to npm through trusted publishing, then creates the GitHub Release with notes generated from the merged pull requests. Configure a trusted publisher for each package on npmjs.com under **Settings → Publishing access → Trusted publishers → GitHub**. Set the workflow file to `release.yml`. Trusted publishing needs the package to exist on npm, so publish a new package once by hand first.

To resume after the tag was pushed, dispatch the workflow with the latest tag as an explicit version, including the prerelease number if there is one. The workflow uses the tagged commit, skips any package version already on npm, and leaves an existing GitHub Release in place. By default, npm uses `latest` for stable releases and the prerelease identifier for prereleases. Pass `dist_tag` to override the npm dist-tag when needed.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](./LICENSE).
