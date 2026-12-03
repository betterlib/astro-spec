import { describe, expect, it } from 'vitest'
import { collectPages } from './collect-pages'

describe('collectPages', () => {
  it('pairs each module with its path, sorted, and leaves out files Astro does not route', () => {
    const users = { GET: () => {} }
    const user = { GET: () => {} }
    const helpers = {}

    expect(
      collectPages(
        {
          '/src/pages/api/users/[id].ts': user,
          '/src/pages/api/users/index.ts': users,
          '/src/pages/api/_helpers.ts': helpers,
        },
        '/src/pages',
      ),
    ).toEqual([
      { path: '/api/users', module: users },
      { path: '/api/users/{id}', module: user },
    ])
  })
})
