import { type Change, diffSchemas, type Schema } from './diff-schemas'

type Media = { schema?: Schema }
type Parameter = { name: string; in: string; required?: boolean; schema?: Schema }
type Operation = {
  deprecated?: boolean
  parameters?: Parameter[]
  requestBody?: { required?: boolean; content?: Record<string, Media> }
  responses?: Record<string, { content?: Record<string, Media> }>
}

/** An OpenAPI 3.1 document, as far as the comparison reads it. */
export type OpenApiDocument = {
  paths?: Record<string, Record<string, unknown>>
}

const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace']

/** One difference between two documents, for the operation named by `operation`. */
export type DocumentChange = Change & { operation: string }

const operationsOf = (document: OpenApiDocument) =>
  new Map(
    Object.entries(document.paths ?? {}).flatMap(([path, item]) =>
      METHODS.filter((method) => item[method]).map(
        (method) => [`${method.toUpperCase()} ${path}`, item[method] as Operation] as const,
      ),
    ),
  )

type Inline = (schema: Schema | undefined) => Schema

const lookUp = (document: OpenApiDocument, ref: string) =>
  ref
    .slice(2)
    .split('/')
    .map((segment) => segment.replaceAll('~1', '/').replaceAll('~0', '~'))
    .reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], document)

// Replaces local references such as #/components/schemas/ActionError with their targets, the
// only kind the documents astro-spec writes use. A reference back into itself becomes {}.
const createInline = (document: OpenApiDocument): Inline => {
  const inline = (value: unknown, seen: Set<string>): unknown => {
    if (Array.isArray(value)) return value.map((item) => inline(item, seen))
    if (typeof value !== 'object' || value === null) return value
    const { $ref, ...rest } = value as Record<string, unknown>
    if (typeof $ref === 'string' && $ref.startsWith('#/')) {
      if (seen.has($ref)) return {}
      return inline(lookUp(document, $ref) ?? {}, new Set([...seen, $ref]))
    }
    return Object.fromEntries(Object.entries(rest).map(([key, item]) => [key, inline(item, seen)]))
  }
  return (schema) => inline(schema ?? {}, new Set()) as Schema
}

type Sides = { before: Inline; after: Inline }

const parameterKey = ({ name, in: location }: Parameter) => `${location} ${name}`

const diffParameters = (before: Operation, after: Operation, inline: Sides): Change[] => {
  const old = new Map(
    (before.parameters ?? []).map((parameter) => [parameterKey(parameter), parameter]),
  )
  const next = new Map(
    (after.parameters ?? []).map((parameter) => [parameterKey(parameter), parameter]),
  )
  return [...new Set([...old.keys(), ...next.keys()])].flatMap((key): Change[] => {
    const oldParameter = old.get(key)
    const nextParameter = next.get(key)
    const location = `parameter ${key}`
    if (!oldParameter) {
      return [
        nextParameter?.required
          ? { breaking: true, location, message: 'Was added as required.' }
          : { breaking: false, location, message: 'Was added.' },
      ]
    }
    if (!nextParameter) return [{ breaking: false, location, message: 'Was removed.' }]
    return [
      ...(nextParameter.required && !oldParameter.required
        ? [{ breaking: true, location, message: 'Is now required.' }]
        : []),
      ...diffSchemas(
        inline.before(oldParameter.schema),
        inline.after(nextParameter.schema),
        'request',
        location,
      ),
    ]
  })
}

const diffContent = (
  before: Record<string, Media> | undefined,
  after: Record<string, Media> | undefined,
  direction: 'request' | 'response',
  location: string,
  inline: Sides,
): Change[] =>
  Object.entries(before ?? {}).flatMap(([mediaType, media]): Change[] => {
    const nextMedia = after?.[mediaType]
    const mediaLocation = `${location} (${mediaType})`
    if (!nextMedia) {
      return [{ breaking: true, location: mediaLocation, message: 'This media type was removed.' }]
    }
    return diffSchemas(
      inline.before(media.schema),
      inline.after(nextMedia.schema),
      direction,
      mediaLocation,
    )
  })

const isSuccess = (status: string) => /^2\d\d$/.test(status)

const diffOperation = (before: Operation, after: Operation, inline: Sides): Change[] => {
  const changes: Change[] = []
  if (after.deprecated && !before.deprecated) {
    changes.push({ breaking: false, location: '', message: 'Is now deprecated.' })
  }
  changes.push(...diffParameters(before, after, inline))
  if (after.requestBody?.required && !before.requestBody?.required) {
    changes.push({ breaking: true, location: 'request body', message: 'Is now required.' })
  }
  changes.push(
    ...diffContent(
      before.requestBody?.content,
      after.requestBody?.content,
      'request',
      'request body',
      inline,
    ),
  )
  for (const [status, response] of Object.entries(before.responses ?? {})) {
    if (!isSuccess(status)) continue
    const nextResponse = after.responses?.[status]
    if (!nextResponse) {
      changes.push({ breaking: true, location: `response ${status}`, message: 'Was removed.' })
      continue
    }
    changes.push(
      ...diffContent(
        response.content,
        nextResponse.content,
        'response',
        `response ${status}`,
        inline,
      ),
    )
  }
  return changes
}

/**
 * Compares two OpenAPI documents and lists what changed for clients, breaking changes first.
 * A change is breaking when a client written against `before` can fail against `after`: an
 * operation or success response was removed, a request now needs or rejects something, or a
 * successful response can now hold something it never held before.
 *
 * @example
 * ```ts
 * const changes = diffDocuments(oldDocument, newDocument)
 * if (changes.some(({ breaking }) => breaking)) process.exitCode = 1
 * ```
 */
export const diffDocuments = (before: OpenApiDocument, after: OpenApiDocument) => {
  const oldOperations = operationsOf(before)
  const nextOperations = operationsOf(after)
  const inline = { before: createInline(before), after: createInline(after) }
  const changes: DocumentChange[] = []
  for (const [operation, oldOperation] of oldOperations) {
    const nextOperation = nextOperations.get(operation)
    if (!nextOperation) {
      changes.push({
        operation,
        breaking: true,
        location: '',
        message: 'The operation was removed.',
      })
      continue
    }
    for (const change of diffOperation(oldOperation, nextOperation, inline)) {
      changes.push({ operation, ...change })
    }
  }
  for (const operation of nextOperations.keys()) {
    if (!oldOperations.has(operation)) {
      changes.push({
        operation,
        breaking: false,
        location: '',
        message: 'The operation was added.',
      })
    }
  }
  return changes.toSorted((a, b) => Number(b.breaking) - Number(a.breaking))
}
