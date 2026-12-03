import { describe, expect, it } from 'vitest'
import { fieldsFromSchema, toFormData, toJsonInput } from './form-fields'

const userSchema = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    role: { type: 'string', enum: ['admin', 'member'] },
    age: { type: 'integer' },
    score: { type: 'number' },
    active: { type: 'boolean' },
    tags: { type: 'array', items: { type: 'string' } },
  },
  required: ['name', 'role'],
}

describe('fieldsFromSchema', () => {
  it('makes one control per property, by type', () => {
    expect(fieldsFromSchema(userSchema)).toEqual([
      { kind: 'text', name: 'name', required: true, options: undefined },
      { kind: 'text', name: 'role', required: true, options: ['admin', 'member'] },
      { kind: 'number', name: 'age', required: false, integer: true },
      { kind: 'number', name: 'score', required: false, integer: false },
      { kind: 'boolean', name: 'active', required: false },
      { kind: 'json', name: 'tags', required: false },
    ])
  })

  it('uses one JSON field for a schema that is not an object', () => {
    expect(fieldsFromSchema({ type: 'array' })).toEqual([
      { kind: 'json', name: '', required: true },
    ])
  })

  it('has no fields without a schema', () => {
    expect(fieldsFromSchema(undefined)).toEqual([])
  })
})

describe('toJsonInput', () => {
  const fields = fieldsFromSchema(userSchema)

  it('converts each value to its schema type and leaves out blank optional fields', () => {
    const input = toJsonInput(fields, {
      name: 'Ada',
      role: 'admin',
      age: '36',
      score: '',
      active: false,
      tags: '["a", "b"]',
    })

    expect(input).toEqual({ name: 'Ada', role: 'admin', age: 36, active: false, tags: ['a', 'b'] })
  })

  it('parses the single JSON field as the whole input', () => {
    expect(toJsonInput(fieldsFromSchema({ type: 'array' }), { '': '[1, 2]' })).toEqual([1, 2])
    expect(toJsonInput(fieldsFromSchema({ type: 'array' }), { '': '' })).toBeUndefined()
  })

  it('throws when a JSON field does not parse', () => {
    expect(() => toJsonInput(fields, { name: 'Ada', role: 'admin', tags: '[' })).toThrow()
  })
})

describe('toFormData', () => {
  it('sends filled fields as strings and a checked box as "on", as a browser form would', () => {
    const fields = fieldsFromSchema(userSchema)
    const formData = toFormData(fields, {
      name: 'Ada',
      role: 'member',
      age: '36',
      score: '',
      active: true,
    })

    expect([...formData]).toEqual([
      ['name', 'Ada'],
      ['role', 'member'],
      ['age', '36'],
      ['active', 'on'],
    ])
  })

  it('leaves out an unchecked box', () => {
    const fields = fieldsFromSchema({ type: 'object', properties: { active: { type: 'boolean' } } })

    expect([...toFormData(fields, { active: false })]).toEqual([])
  })
})
