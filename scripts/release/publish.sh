#!/usr/bin/env bash
set -euo pipefail

# core is private and bundled into openapi, toolbar and endpoints. A package goes after the
# packages it depends on with the same version: ui after openapi, astro-spec after client and
# diff.
for dir in packages/openapi packages/ui packages/toolbar packages/endpoints packages/client packages/mock packages/diff packages/astro-spec; do
  path=$(node -p "const p = require('./$dir/package.json'); encodeURIComponent(p.name) + '/' + p.version")
  status=$(curl --silent --show-error --output /dev/null --write-out '%{http_code}' --max-time 30 "https://registry.npmjs.org/$path")
  case "$status" in
    200) echo "$path is already published." ;;
    404)
      cp LICENSE "$dir/"
      pnpm publish "$dir" --access public --provenance --no-git-checks --ignore-scripts --tag "$DIST_TAG"
      ;;
    *) printf 'npm registry lookup for %s failed (HTTP %s).\n' "$path" "$status" >&2; exit 1 ;;
  esac
done
