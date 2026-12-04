export type Schema = {
  $ref?: string
  type?: string | string[]
  format?: string
  enum?: unknown[]
  const?: unknown
  default?: unknown
  properties?: Record<string, Schema>
  items?: Schema
  minItems?: number
  maxItems?: number
  minLength?: number
  maxLength?: number
  minimum?: number
  maximum?: number
  exclusiveMinimum?: number
  exclusiveMaximum?: number
  anyOf?: Schema[]
  oneOf?: Schema[]
  allOf?: Schema[]
}

export type FakeOptions = {
  /** Makes the values differ between schemas while staying the same between runs. */
  seed?: string
  /** Returns a `Date` for `date-time` strings, as devalue decodes them in action results. */
  dates?: 'date' | 'string'
  /** Looks up a local `$ref` such as `#/components/schemas/User`. */
  resolveRef?: (ref: string) => Schema | undefined
}

// mulberry32: a small seeded generator, so a document always yields the same mock data.
const createRandom = (seed: string) => {
  let state = [...seed].reduce(
    (hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619),
    2166136261,
  )
  return () => {
    state = (state + 0x6d2b79f5) | 0
    const a = Math.imul(state ^ (state >>> 15), 1 | state)
    const b = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a
    return ((b ^ (b >>> 14)) >>> 0) / 4294967296
  }
}

type Context = {
  random: () => number
  dates: 'date' | 'string'
  resolveRef: (ref: string) => Schema | undefined
  refs: string[]
}

const pick = <T>(values: T[], random: () => number) => values[Math.floor(random() * values.length)]

const integerBetween = (low: number, high: number, random: () => number) =>
  low + Math.floor(random() * (high - low + 1))

const firstType = (schema: Schema) => {
  const types = Array.isArray(schema.type) ? schema.type : schema.type ? [schema.type] : []
  return types.find((type) => type !== 'null') ?? types[0]
}

const fakeString = (schema: Schema, key: string, context: Context) => {
  const n = integerBetween(1, 999, context.random)
  const day = new Date(Date.UTC(2026, 0, 1) + integerBetween(0, 364, context.random) * 86_400_000)
  switch (schema.format) {
    case 'date-time':
      return context.dates === 'date' ? day : day.toISOString()
    case 'date':
      return day.toISOString().slice(0, 10)
    case 'email':
      return `user${n}@example.com`
    case 'uri':
    case 'url':
      return `https://example.com/${key || 'item'}/${n}`
    case 'uuid':
      return Array.from({ length: 30 }, () => integerBetween(0, 15, context.random).toString(16))
        .join('')
        .replace(/^(.{8})(.{4})(.{3})(.{3})(.{12})$/, '$1-$2-4$3-a$4-$5')
  }
  const text = `${key || 'text'} ${n}`
  const minLength = schema.minLength ?? 0
  const padded = text.length < minLength ? text.padEnd(minLength, 'x') : text
  return padded.slice(0, schema.maxLength ?? padded.length)
}

const fakeNumber = (schema: Schema, integer: boolean, context: Context) => {
  const step = integer ? 1 : 0.01
  const lowBound =
    schema.minimum ??
    (schema.exclusiveMinimum === undefined ? undefined : schema.exclusiveMinimum + step)
  const highBound =
    schema.maximum ??
    (schema.exclusiveMaximum === undefined ? undefined : schema.exclusiveMaximum - step)
  // Without a lower bound, values start just above zero, unless the upper bound is below that.
  const low = lowBound ?? (highBound === undefined || highBound >= step ? step : highBound - 100)
  const high = highBound ?? low + 100 - step
  if (integer) return integerBetween(Math.ceil(low), Math.floor(high), context.random)
  return Math.round((low + context.random() * (high - low)) * 100) / 100
}

const fake = (schema: Schema, key: string, context: Context): unknown => {
  if (schema.$ref) {
    // A schema that contains itself, such as a tree, stops after one level.
    if (context.refs.includes(schema.$ref)) return undefined
    const target = context.resolveRef(schema.$ref) ?? {}
    return fake(target, key, { ...context, refs: [...context.refs, schema.$ref] })
  }
  if (schema.const !== undefined) return schema.const
  if (schema.enum) return pick(schema.enum, context.random)
  if (schema.default !== undefined) return schema.default
  if (schema.allOf) {
    const merged = schema.allOf.map((member) => fake(member, key, context))
    return merged.every(
      (value) => typeof value === 'object' && value !== null && !Array.isArray(value),
    )
      ? Object.assign({}, ...merged)
      : merged[0]
  }
  const members = schema.anyOf ?? schema.oneOf
  if (members) {
    const member = members.find((option) => firstType(option) !== 'null') ?? members[0]
    return member ? fake(member, key, context) : null
  }
  switch (firstType(schema) ?? (schema.properties ? 'object' : undefined)) {
    case 'object':
      return Object.fromEntries(
        Object.entries(schema.properties ?? {}).flatMap(([name, property]) => {
          const value = fake(property, name, context)
          return value === undefined ? [] : [[name, value]]
        }),
      )
    case 'array': {
      const length = Math.min(Math.max(schema.minItems ?? 2, 0), schema.maxItems ?? Infinity)
      return Array.from({ length }, () => fake(schema.items ?? {}, key, context))
    }
    case 'string':
      return fakeString(schema, key, context)
    case 'integer':
      return fakeNumber(schema, true, context)
    case 'number':
      return fakeNumber(schema, false, context)
    case 'boolean':
      return context.random() < 0.5
    case 'null':
      return null
    default:
      return undefined
  }
}

/**
 * Makes a value that matches a JSON Schema, for mock responses. The same schema and seed always
 * give the same value. A schema that allows anything, `{}`, gives `undefined`.
 *
 * @example
 * ```ts
 * fakeValue({ type: 'object', properties: { id: { type: 'string', format: 'uuid' } } })
 * // => { id: '3f1c…' }
 * ```
 */
export const fakeValue = (
  schema: Schema,
  { seed = '', dates = 'string', resolveRef = () => undefined }: FakeOptions = {},
) => fake(schema, '', { random: createRandom(seed), dates, resolveRef, refs: [] })
