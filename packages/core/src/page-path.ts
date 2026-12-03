const SCRIPT_EXTENSION = /\.[cm]?[jt]s$/
const DYNAMIC_SEGMENT = /\[(?:\.\.\.)?([^\]]+)\]/g

/**
 * Turns the path of a script in `src/pages`, relative to that directory and with forward
 * slashes, into the OpenAPI path it serves: `api/users/[id].ts` becomes `/api/users/{id}`.
 * Returns `undefined` for files Astro does not route, such as `_helpers.ts`.
 */
export const pagePath = (file: string) => {
  const segments = file.replace(SCRIPT_EXTENSION, '').split('/')
  if (segments.some((segment) => segment.startsWith('_'))) return undefined
  if (segments.at(-1) === 'index') segments.pop()
  return `/${segments.map((segment) => segment.replace(DYNAMIC_SEGMENT, '{$1}')).join('/')}`
}
