import { parse } from 'devalue'

// Shows the types devalue preserves in a readable form instead of `{}`.
const displayReplacer = (_key: string, value: unknown) => {
  if (value instanceof Set) return { Set: [...value] }
  if (value instanceof Map) return { Map: Object.fromEntries(value) }
  if (typeof value === 'bigint') return `${value}n`
  if (value === undefined) return 'undefined'
  return value
}

// JSON.stringify calls toJSON before the replacer, so dates are converted here first.
const withDatesTagged = (value: unknown): unknown => {
  if (value instanceof Date) return { Date: value.toISOString() }
  if (Array.isArray(value)) return value.map(withDatesTagged)
  if (value instanceof Set) return new Set([...value].map(withDatesTagged))
  if (value instanceof Map) {
    return new Map([...value].map(([key, entry]) => [key, withDatesTagged(entry)]))
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, withDatesTagged(entry)]),
    )
  }
  return value
}

/**
 * Describes an action's HTTP response for display: the status, and the body decoded from
 * devalue or JSON and pretty-printed.
 */
export const describeResponse = (status: number, contentType: string | null, body: string) => {
  const heading = `${status} ${status < 400 ? 'OK' : 'Error'}`
  if (status === 204 || body === '') return { ok: status < 400, heading, text: '(no content)' }
  const value = contentType?.includes('devalue')
    ? parse(body)
    : contentType?.includes('json')
      ? JSON.parse(body)
      : body
  const text =
    typeof value === 'string' && !contentType?.includes('devalue')
      ? value
      : JSON.stringify(withDatesTagged(value), displayReplacer, 2)
  return { ok: status < 400, heading, text }
}
