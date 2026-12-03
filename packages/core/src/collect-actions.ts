export type CollectedAction = {
  /** The dot-separated path in `server`, such as `user.get`. */
  name: string
  action: object
}

// Every Astro version's defineAction returns a function with an `orThrow` method.
const isAction = (value: unknown): value is object =>
  typeof value === 'function' && 'orThrow' in value

const isNamespace = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

/** Walks the `server` export of `src/actions` and yields every action, nested ones included. */
export function* collectActions(
  server: Record<string, unknown>,
  prefix = '',
): Generator<CollectedAction> {
  for (const [key, value] of Object.entries(server)) {
    const name = `${prefix}${key}`
    if (isAction(value)) {
      yield { name, action: value }
    } else if (isNamespace(value)) {
      yield* collectActions(value, `${name}.`)
    }
  }
}
