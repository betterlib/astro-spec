#!/usr/bin/env bash
set -euo pipefail

BOT_ID="$(gh api "users/${APP_SLUG}%5Bbot%5D" --jq .id)"
git config user.name "${APP_SLUG}[bot]"
git config user.email "${BOT_ID}+${APP_SLUG}[bot]@users.noreply.github.com"
git add -- package.json packages/*/package.json
if ! git diff --cached --quiet; then
  git commit -m "release: $TAG"
fi
git tag "$TAG"
git push --atomic origin "HEAD:$GITHUB_REF" "refs/tags/$TAG"
