import { zodToJsonSchema } from 'zod-to-json-schema'

export type JsonSchema = { [key: string]: unknown }

/** Zod 4's `toJSONSchema`, taken from the `astro/zod` the project uses. */
export type Zod4ToJsonSchema = (schema: never, params: Zod4ToJsonSchemaParams) => JsonSchema

type Zod4ToJsonSchemaParams = {
  target: 'draft-2020-12'
  io: 'input' | 'output'
  unrepresentable: 'any'
  override: (context: {
    zodSchema: { _zod: { def: { type: string } } }
    jsonSchema: JsonSchema
  }) => void
}

/**
 * Converts a Zod 3 or Zod 4 schema to a JSON Schema for OpenAPI 3.1, without the `$schema` key.
 *
 * `io` picks which side of transforms, pipes and defaults to describe: `input` for what a client
 * sends, `output` for what a handler returns. Dates become `date-time` strings with both Zod
 * versions; other types JSON Schema cannot express become `{}`.
 */
export const toJsonSchema = (
  schema: object,
  io: 'input' | 'output',
  zod4ToJsonSchema: Zod4ToJsonSchema | undefined,
) => {
  if ('_zod' in schema) {
    if (!zod4ToJsonSchema) {
      throw new Error(
        'Found a Zod 4 schema, but `astro/zod` has no `toJSONSchema`. Import `z` from `astro/zod`.',
      )
    }
    const { $schema: _, ...jsonSchema } = zod4ToJsonSchema(schema as never, {
      target: 'draft-2020-12',
      io,
      unrepresentable: 'any',
      override: ({ zodSchema, jsonSchema }) => {
        if (zodSchema._zod.def.type === 'date') {
          jsonSchema.type = 'string'
          jsonSchema.format = 'date-time'
        }
      },
    })
    return jsonSchema
  }
  if ('_def' in schema) {
    const { $schema: _, ...jsonSchema } = zodToJsonSchema(
      schema as Parameters<typeof zodToJsonSchema>[0],
      {
        target: 'jsonSchema2019-09',
        $refStrategy: 'none',
        pipeStrategy: io,
        effectStrategy: io === 'input' ? 'input' : 'any',
      },
    ) as JsonSchema
    return jsonSchema
  }
  throw new Error('Expected a Zod 3 or Zod 4 schema.')
}
