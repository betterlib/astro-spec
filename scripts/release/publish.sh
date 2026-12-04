#!/usr/bin/env bash
set -euo pipefail

# push.sh already pushed the tags. Changesets skips versions that are already on npm, so a
# rerun publishes only what failed.
args=(--no-git-tag)
if [[ -n ${DIST_TAG:-} ]]; then
  args+=(--tag "$DIST_TAG")
fi
pnpm exec changeset publish "${args[@]}"
