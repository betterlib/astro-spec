#!/usr/bin/env bash
set -euo pipefail

while read -r tag directory; do
  if gh release view "$tag" >/dev/null 2>&1; then
    continue
  fi
  version=${tag##*@}
  # The notes are this version's section of the package's CHANGELOG.md.
  notes=$(awk -v heading="## $version" '$0 == heading { found = 1; next } found && /^## / { exit } found' "$directory/CHANGELOG.md")
  flags=(--verify-tag --notes "$notes")
  if [[ $version == *-* ]]; then
    flags+=(--prerelease)
  fi
  gh release create "$tag" "${flags[@]}"
done < <(node scripts/release/release-tags.js)
