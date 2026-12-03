import { describe, expect, it } from 'vitest'
import { pagePath } from './page-path'

describe('pagePath', () => {
  it.each([
    ['api/users.ts', '/api/users'],
    ['api/users/index.ts', '/api/users'],
    ['index.js', '/'],
    ['api/users/[id].ts', '/api/users/{id}'],
    ['api/files/[...path].mts', '/api/files/{path}'],
    ['api/posts/post-[slug].ts', '/api/posts/post-{slug}'],
    ['feed.json.ts', '/feed.json'],
  ])('routes %s to %s', (file, path) => {
    expect(pagePath(file)).toBe(path)
  })

  it.each(['_helpers.ts', 'api/_shared/db.ts'])('leaves %s out, as Astro does', (file) => {
    expect(pagePath(file)).toBeUndefined()
  })
})
