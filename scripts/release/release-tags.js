import { readdirSync, readFileSync } from 'node:fs'

// Prints one line per public package: its release tag, such as `@astro-spec/openapi@1.2.0`,
// then its directory. Changesets tags releases the same way.
for (const directory of readdirSync('packages')) {
  const {
    name,
    version,
    private: isPrivate,
  } = JSON.parse(readFileSync(`packages/${directory}/package.json`, 'utf8'))
  if (!isPrivate) console.log(`${name}@${version} packages/${directory}`)
}
