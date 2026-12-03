import type { JsonSchema } from '@astro-spec/core'

/** One control in the form generated from an action's input schema. */
export type Field =
  | { kind: 'text'; name: string; required: boolean; options: string[] | undefined }
  | { kind: 'number'; name: string; required: boolean; integer: boolean }
  | { kind: 'boolean'; name: string; required: boolean }
  /** A textarea for JSON; `name` is `''` when the whole input is one value. */
  | { kind: 'json'; name: string; required: boolean }

export type FieldValues = Record<string, string | boolean>

const fieldFor = (name: string, schema: JsonSchema, required: boolean): Field => {
  const enumValues = schema.enum
  if (Array.isArray(enumValues) && enumValues.every((value) => typeof value === 'string')) {
    return { kind: 'text', name, required, options: enumValues }
  }
  switch (schema.type) {
    case 'string':
      return { kind: 'text', name, required, options: undefined }
    case 'number':
    case 'integer':
      return { kind: 'number', name, required, integer: schema.type === 'integer' }
    case 'boolean':
      return { kind: 'boolean', name, required }
    default:
      return { kind: 'json', name, required }
  }
}

/**
 * Turns an action's input schema into form controls: one per property of an object schema,
 * or a single JSON textarea for any other schema. No schema means no input.
 */
export const fieldsFromSchema = (schema: JsonSchema | undefined): Field[] => {
  if (!schema) return []
  const properties = schema.properties as Record<string, JsonSchema> | undefined
  if (schema.type !== 'object' || !properties) return [{ kind: 'json', name: '', required: true }]
  const required = new Set((schema.required as string[] | undefined) ?? [])
  return Object.entries(properties).map(([name, property]) =>
    fieldFor(name, property, required.has(name)),
  )
}

const isBlank = (value: string | boolean | undefined) => value === undefined || value === ''

const parseValue = (field: Field, value: string | boolean) => {
  switch (field.kind) {
    case 'text':
      return value
    case 'number':
      return Number(value)
    case 'boolean':
      return value === true
    case 'json':
      return JSON.parse(String(value))
  }
}

/**
 * Builds the JSON body for an action from the form values. Blank optional fields are left out,
 * so the action's schema applies its defaults. Throws when a JSON field does not parse.
 */
export const toJsonInput = (fields: Field[], values: FieldValues) => {
  const [root] = fields
  if (root?.kind === 'json' && root.name === '') {
    return isBlank(values['']) ? undefined : JSON.parse(String(values['']))
  }
  return Object.fromEntries(
    fields
      .filter((field) => field.kind === 'boolean' || !isBlank(values[field.name]))
      .map((field) => [field.name, parseValue(field, values[field.name] ?? false)]),
  )
}

/**
 * Builds the form data for an action with `accept: 'form'`. Astro converts the strings back
 * with the action's schema; an unchecked checkbox is left out, as a browser form would.
 */
export const toFormData = (fields: Field[], values: FieldValues) => {
  const formData = new FormData()
  for (const field of fields) {
    const value = values[field.name]
    if (field.kind === 'boolean') {
      if (value === true) formData.set(field.name, 'on')
    } else if (!isBlank(value)) {
      formData.set(field.name, String(value))
    }
  }
  return formData
}
