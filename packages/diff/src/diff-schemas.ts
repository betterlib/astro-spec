export type Schema = {
  $ref?: string
  type?: string | string[]
  enum?: unknown[]
  const?: unknown
  properties?: Record<string, Schema>
  required?: string[]
  additionalProperties?: boolean | Schema
  items?: Schema
  anyOf?: Schema[]
  oneOf?: Schema[]
  allOf?: Schema[]
}

export type Change = { breaking: boolean; location: string; message: string }

/** `request` for what clients send, `response` for what they receive. */
export type Direction = 'request' | 'response'

const jsonType = (value: unknown) =>
  value === null
    ? 'null'
    : Array.isArray(value)
      ? 'array'
      : Number.isInteger(value)
        ? 'integer'
        : typeof value

// The JSON types a schema allows, or undefined when it allows any value.
const typesOf = (schema: Schema): Set<string> | undefined => {
  if (schema.type !== undefined) {
    return new Set(Array.isArray(schema.type) ? schema.type : [schema.type])
  }
  if (schema.const !== undefined) return new Set([jsonType(schema.const)])
  if (schema.enum) return new Set(schema.enum.map(jsonType))
  const members = schema.anyOf ?? schema.oneOf
  if (!members) return undefined
  const memberTypes = members.map(typesOf)
  if (memberTypes.some((types) => types === undefined)) return undefined
  return new Set(memberTypes.flatMap((types) => [...(types ?? [])]))
}

// Every value of type `type` is also allowed by `allowed`; every integer is a number.
const allows = (allowed: Set<string>, type: string) =>
  allowed.has(type) || (type === 'integer' && allowed.has('number'))

const valuesOf = (schema: Schema) => (schema.const !== undefined ? [schema.const] : schema.enum)

const sameValue = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

const at = (location: string, key: string) => (location ? `${location}.${key}` : key)

/**
 * Lists the differences between two versions of a schema that matter to a client. In a request,
 * a change is breaking when the new schema rejects something the old one accepted; in a
 * response, when the new schema allows something the old one never produced.
 *
 * Both schemas must have their `$ref`s inlined. It compares types, enum values, object
 * properties and their `required` lists, and array items. Other keywords, such as string
 * lengths, are not compared.
 */
export const diffSchemas = (
  old: Schema,
  next: Schema,
  direction: Direction,
  location = '',
): Change[] => {
  // What the old side allowed must stay allowed: the client sends it, or the server answers it.
  const [narrow, wide] = direction === 'request' ? [old, next] : [next, old]
  const breaking = (message: string): Change => ({ breaking: true, location, message })
  const changes: Change[] = []

  const narrowTypes = typesOf(narrow)
  const wideTypes = typesOf(wide)
  if (wideTypes) {
    const lost = narrowTypes ? [...narrowTypes].filter((type) => !allows(wideTypes, type)) : ['any']
    if (lost.length > 0) {
      changes.push(
        breaking(
          direction === 'request'
            ? `No longer accepts ${lost.join(', ')}.`
            : `Can now be ${lost.join(', ')}.`,
        ),
      )
    }
  }

  const narrowValues = valuesOf(narrow)
  const wideValues = valuesOf(wide)
  if (wideValues) {
    const list = (values: unknown[]) => values.map((value) => JSON.stringify(value)).join(', ')
    if (!narrowValues) {
      changes.push(
        breaking(
          direction === 'request'
            ? `Only accepts ${list(wideValues)}.`
            : 'Is no longer limited to fixed values.',
        ),
      )
    } else {
      const lost = narrowValues.filter(
        (value) => !wideValues.some((other) => sameValue(value, other)),
      )
      if (lost.length > 0) {
        changes.push(
          breaking(
            direction === 'request'
              ? `No longer accepts ${list(lost)}.`
              : `Can now be ${list(lost)}.`,
          ),
        )
      }
    }
  }

  const oldProperties = old.properties ?? {}
  const nextProperties = next.properties ?? {}
  const oldRequired = new Set(old.required ?? [])
  const nextRequired = new Set(next.required ?? [])
  for (const name of new Set([...Object.keys(oldProperties), ...Object.keys(nextProperties)])) {
    const property = at(location, name)
    const oldProperty = oldProperties[name]
    const nextProperty = nextProperties[name]
    if (direction === 'request') {
      if (nextRequired.has(name) && !oldRequired.has(name)) {
        changes.push({ breaking: true, location: property, message: 'Is now required.' })
      } else if (oldProperty && !nextProperty) {
        changes.push({
          breaking: next.additionalProperties === false,
          location: property,
          message: 'Was removed.',
        })
      } else if (!oldProperty && nextProperty) {
        changes.push({ breaking: false, location: property, message: 'Was added.' })
      }
    } else if (oldRequired.has(name) && !nextRequired.has(name)) {
      changes.push({
        breaking: true,
        location: property,
        message: nextProperty ? 'Is no longer always present.' : 'Was removed.',
      })
    } else if (!oldProperty && nextProperty) {
      changes.push({ breaking: false, location: property, message: 'Was added.' })
    }
    if (oldProperty && nextProperty) {
      changes.push(...diffSchemas(oldProperty, nextProperty, direction, property))
    }
  }

  if (old.items && next.items) {
    changes.push(...diffSchemas(old.items, next.items, direction, at(location, '[]')))
  }
  return changes
}
