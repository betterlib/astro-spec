import { describe, expect, it } from 'vitest'
import { fakeValue, type Schema } from './fake-value'

describe('fakeValue', () => {
  it('gives the same value for the same schema and seed, and another for another seed', () => {
    const schema: Schema = {
      type: 'object',
      properties: { id: { type: 'string', format: 'uuid' } },
    }

    expect(fakeValue(schema, { seed: 'a' })).toEqual(fakeValue(schema, { seed: 'a' }))
    expect(fakeValue(schema, { seed: 'a' })).not.toEqual(fakeValue(schema, { seed: 'b' }))
  })

  it('makes every property of an object, with values of the right type', () => {
    const value = fakeValue({
      type: 'object',
      properties: {
        name: { type: 'string' },
        age: { type: 'integer', minimum: 18, maximum: 20 },
        score: { type: 'number', exclusiveMinimum: 0, exclusiveMaximum: 1 },
        admin: { type: 'boolean' },
        tags: { type: 'array', items: { type: 'string' }, minItems: 3 },
        nickname: { anyOf: [{ type: 'string' }, { type: 'null' }] },
      },
    }) as Record<string, unknown>

    expect(value).toEqual({
      name: expect.any(String),
      age: expect.any(Number),
      score: expect.any(Number),
      admin: expect.any(Boolean),
      tags: [expect.any(String), expect.any(String), expect.any(String)],
      nickname: expect.any(String),
    })
    expect(
      Number.isInteger(value.age) && (value.age as number) >= 18 && (value.age as number) <= 20,
    ).toBe(true)
    expect((value.score as number) > 0 && (value.score as number) < 1).toBe(true)
  })

  it.each([
    { schema: { type: 'integer', exclusiveMaximum: 0 }, inRange: (n: number) => n < 0 },
    { schema: { type: 'number', exclusiveMaximum: 0 }, inRange: (n: number) => n < 0 },
    { schema: { type: 'integer', maximum: -5 }, inRange: (n: number) => n <= -5 },
    { schema: { type: 'number', maximum: 0.005 }, inRange: (n: number) => n <= 0.005 },
  ])('stays below an upper bound under zero, such as $schema', ({ schema, inRange }) => {
    for (const seed of ['a', 'b', 'c', 'd']) {
      expect(inRange(fakeValue(schema, { seed }) as number)).toBe(true)
    }
  })

  it('uses const, enum and default values', () => {
    expect(fakeValue({ const: 'fixed' })).toBe('fixed')
    expect(['a', 'b']).toContain(fakeValue({ enum: ['a', 'b'] }))
    expect(fakeValue({ type: 'string', default: 'hello' })).toBe('hello')
  })

  it('formats strings and keeps them within their length limits', () => {
    expect(fakeValue({ type: 'string', format: 'email' })).toMatch(/^user\d+@example\.com$/)
    expect(fakeValue({ type: 'string', format: 'date' })).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(fakeValue({ type: 'string', format: 'uuid' })).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/,
    )
    expect(fakeValue({ type: 'string', minLength: 20 })).toHaveLength(20)
    expect((fakeValue({ type: 'string', maxLength: 3 }) as string).length).toBeLessThanOrEqual(3)
  })

  it('gives a Date or an ISO string for a date-time, as asked', () => {
    const schema: Schema = { type: 'string', format: 'date-time' }

    expect(fakeValue(schema, { dates: 'date' })).toBeInstanceOf(Date)
    expect(new Date(fakeValue(schema) as string).toISOString()).toBe(fakeValue(schema))
  })

  it('follows references and stops at a schema that contains itself', () => {
    const schemas: Record<string, Schema> = {
      Node: {
        type: 'object',
        properties: { name: { type: 'string' }, child: { $ref: '#/components/schemas/Node' } },
      },
    }

    const value = fakeValue(
      { $ref: '#/components/schemas/Node' },
      { resolveRef: (ref) => schemas[ref.split('/').at(-1) ?? ''] },
    )

    expect(value).toEqual({ name: expect.any(String) })
  })

  it('merges the objects of an allOf and gives undefined for a schema that allows anything', () => {
    expect(
      fakeValue({
        allOf: [
          { type: 'object', properties: { a: { const: 1 } } },
          { type: 'object', properties: { b: { const: 2 } } },
        ],
      }),
    ).toEqual({ a: 1, b: 2 })
    expect(fakeValue({})).toBeUndefined()
  })
})
