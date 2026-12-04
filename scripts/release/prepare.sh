#!/usr/bin/env bash
set -euo pipefail

expected=${TAG#v}
if [[ $RETRY == true ]]; then
  tagged=$(git rev-parse --verify "refs/tags/$TAG^{commit}")
  if [[ $tagged != "$(git rev-parse HEAD)" ]]; then
    git switch --detach "$tagged"
    echo 'changed_ref=true' >> "$GITHUB_OUTPUT"
  fi
  for manifest in package.json packages/*/package.json; do
    if [[ $(node -p "require('./$manifest').version") != "$expected" ]]; then
      echo "$manifest at $TAG does not match the tag." >&2
      exit 1
    fi
  done
else
  # The playgrounds are workspace packages too, but they are never published.
  pnpm --include-workspace-root --filter './packages/*' exec npm pkg set "version=$expected"
fi
