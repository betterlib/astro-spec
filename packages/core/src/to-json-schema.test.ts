import { describe, expect, it } from 'vitest'
import * as z4 from 'zod'
import { z as z3 } from 'zod/v3'
import { toJsonSchema, type Zod4ToJsonSchema } from './to-json-schema'

const zod4ToJsonSchema = z4.toJSONSchema as unknown as Zod4ToJsonSchema

const convert = (schema: object, io: 'input' | 'output') =>
  toJsonSchema(schema, io, zod4ToJsonSchema)

describe.each([
  {
    zod: 'Zod 3',
    object: z3.object({ id: z3.string(), age: z3.number().optional() }),
    transformed: z3.object({ count: z3.string().transform((value) => value.length) }),
    dated: z3.object({ at: z3.date() }),
  },
  {
    zod: 'Zod 4',
    object: z4.object({ id: z4.string(), age: z4.number().optional() }),
    transformed: z4.object({ count: z4.string().transform((value) => value.length) }),
    dated: z4.object({ at: z4.date() }),
  },
])('toJsonSchema with $zod', ({ object, transformed, dated }) => {
  it('converts an object schema and drops $schema', () => {
    const schema = convert(object, 'input')

    expect(schema).not.toHaveProperty('$schema')
    expect(schema).toMatchObject({
      type: 'object',
      properties: { id: { type: 'string' }, age: { type: 'number' } },
      required: ['id'],
    })
  })

  it('describes what a client sends for input and what a handler returns for output', () => {
    expect(convert(transformed, 'input')).toMatchObject({
      properties: { count: { type: 'string' } },
    })
    expect(convert(transformed, 'output')).toMatchObject({ properties: { count: {} } })
    expect(convert(transformed, 'output').properties).not.toMatchObject({
      count: { type: 'string' },
    })
  })

  it('describes dates as date-time strings', () => {
    expect(convert(dated, 'output')).toMatchObject({
      properties: { at: { type: 'string', format: 'date-time' } },
    })
  })
})

describe('toJsonSchema errors', () => {
  it('needs the Zod 4 converter for a Zod 4 schema', () => {
    expect(() => toJsonSchema(z4.string(), 'input', undefined)).toThrow(/toJSONSchema/)
  })

  it('rejects a value that is not a Zod schema', () => {
    expect(() => toJsonSchema({ type: 'string' }, 'input', zod4ToJsonSchema)).toThrow(/Zod/)
  })
})
