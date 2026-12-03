import { describe, expect, it } from 'vitest'
import { collectActions } from './collect-actions'

const fakeAction = () => Object.assign(async () => ({}), { orThrow: async () => ({}) })

describe('collectActions', () => {
  it('names nested actions by their dot-separated path', () => {
    const ping = fakeAction()
    const get = fakeAction()
    const remove = fakeAction()
    const server = { ping, user: { get, admin: { remove } } }

    expect([...collectActions(server)]).toEqual([
      { name: 'ping', action: ping },
      { name: 'user.get', action: get },
      { name: 'user.admin.remove', action: remove },
    ])
  })

  it('skips values that are neither actions nor namespaces', () => {
    const server = { version: '1', helper: () => {}, empty: null, ping: fakeAction() }

    expect([...collectActions(server)].map(({ name }) => name)).toEqual(['ping'])
  })
})
