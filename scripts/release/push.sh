#!/usr/bin/env bash
set -euo pipefail

git config user.name 'github-actions[bot]'
git config user.email 'github-actions[bot]@users.noreply.github.com'
git add -A -- .changeset packages
if ! git diff --cached --quiet; then
  git commit -m 'release: version packages'
fi

# Tag every package version that has no tag yet. A rerun after a failed publish finds the
# tags already there and pushes nothing.
refs=()
while read -r tag _; do
  if ! git rev-parse --verify --quiet "refs/tags/$tag" >/dev/null; then
    git tag "$tag"
    refs+=("refs/tags/$tag")
  fi
done < <(node scripts/release/release-tags.js)

if [[ ${#refs[@]} -gt 0 ]]; then
  git push --atomic origin "HEAD:$GITHUB_REF" "${refs[@]}"
fi
