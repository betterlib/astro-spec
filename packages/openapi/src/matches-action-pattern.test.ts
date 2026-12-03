import { describe, expect, it } from 'vitest'
import { matchesActionPattern } from './matches-action-pattern'

describe('matchesActionPattern', () => {
  it.each([
    ['internal.*', 'internal.users', true],
    ['internal.*', 'internal.users.list', true],
    ['internal.*', 'internal', false],
    ['internal.*', 'public.internal.users', false],
    ['user.get', 'user.get', true],
    ['user.get', 'user.getAll', false],
    ['*.delete', 'user.delete', true],
    ['user.get', 'userxget', false],
  ])('%s against %s is %s', (pattern, name, expected) => {
    expect(matchesActionPattern(name, pattern)).toBe(expected)
  })
})
