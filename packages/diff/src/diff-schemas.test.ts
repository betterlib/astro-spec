import { describe, expect, it } from 'vitest'
import { type Direction, diffSchemas, type Schema } from './diff-schemas'

const object = (properties: Record<string, Schema>, required: string[] = [], extra = {}) => ({
  type: 'object',
  properties,
  required,
  ...extra,
})
const string: Schema = { type: 'string' }

// Each row: a change and whether it breaks a request and a response.
const rows: [string, Schema, Schema, { request: boolean; response: boolean }][] = [
  ['no change', string, string, { request: false, response: false }],
  ['string to number', string, { type: 'number' }, { request: true, response: true }],
  [
    'integer to number',
    { type: 'integer' },
    { type: 'number' },
    { request: false, response: true },
  ],
  [
    'number to integer',
    { type: 'number' },
    { type: 'integer' },
    { request: true, response: false },
  ],
  [
    'nullable string to string',
    { anyOf: [string, { type: 'null' }] },
    string,
    { request: true, response: false },
  ],
  [
    'string to nullable string',
    string,
    { anyOf: [string, { type: 'null' }] },
    { request: false, response: true },
  ],
  ['any value to string', {}, string, { request: true, response: false }],
  ['string to any value', string, {}, { request: false, response: true }],
  [
    'an enum value removed',
    { enum: ['a', 'b'] },
    { enum: ['a'] },
    { request: true, response: false },
  ],
  [
    'an enum value added',
    { enum: ['a'] },
    { enum: ['a', 'b'] },
    { request: false, response: true },
  ],
  ['an enum added', string, { type: 'string', enum: ['a'] }, { request: true, response: false }],
  ['an enum dropped', { type: 'string', enum: ['a'] }, string, { request: false, response: true }],
  [
    'a property made required',
    object({ name: string }),
    object({ name: string }, ['name']),
    { request: true, response: false },
  ],
  [
    'a property made optional',
    object({ name: string }, ['name']),
    object({ name: string }),
    { request: false, response: true },
  ],
  [
    'a required property removed',
    object({ name: string }, ['name']),
    object({}),
    { request: false, response: true },
  ],
  [
    'a property removed from a closed object',
    object({ name: string }),
    object({}, [], { additionalProperties: false }),
    { request: true, response: false },
  ],
  [
    'a required property added',
    object({}),
    object({ name: string }, ['name']),
    { request: true, response: false },
  ],
  [
    'an optional property added',
    object({}),
    object({ name: string }),
    { request: false, response: false },
  ],
  [
    'a nested property type changed',
    object({ user: object({ age: { type: 'integer' } }) }),
    object({ user: object({ age: string }) }),
    { request: true, response: true },
  ],
  [
    'an array item type changed',
    { type: 'array', items: string },
    { type: 'array', items: { type: 'number' } },
    { request: true, response: true },
  ],
]

describe('diffSchemas', () => {
  for (const direction of ['request', 'response'] satisfies Direction[]) {
    it.each(rows)(`treats %s in a ${direction}`, (_, old, next, expected) => {
      const changes = diffSchemas(old, next, direction)

      expect(changes.some(({ breaking }) => breaking)).toBe(expected[direction])
    })
  }

  it('names the property and explains the change', () => {
    const changes = diffSchemas(
      object({ user: object({ name: string }, ['name']) }, ['user']),
      object({ user: object({ name: string }) }, ['user']),
      'response',
    )

    expect(changes).toEqual([
      { breaking: true, location: 'user.name', message: 'Is no longer always present.' },
    ])
  })
})
