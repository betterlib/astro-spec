import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { type DocumentChange, diffDocuments, type OpenApiDocument } from './diff-documents'

const HELP = `Usage: astro-spec-diff OLD NEW [--json]

Compare two OpenAPI documents and exit with status 1 when NEW breaks clients of OLD.

  OLD, NEW    Path or URL of each document
  --json      Print the changes as JSON
  -h, --help  Show this help
`

const readDocument = async (input: string) =>
  JSON.parse(
    /^https?:\/\//.test(input)
      ? await (await fetch(input)).text()
      : await readFile(resolve(input), 'utf8'),
  ) as OpenApiDocument

const formatChange = ({ breaking, operation, location, message }: DocumentChange) =>
  `${breaking ? 'BREAKING' : 'info    '}  ${operation}${location ? `  ${location}` : ''}: ${message}`

/**
 * Runs the `astro-spec-diff` command with the given arguments, without the node and script
 * paths. Resolves to `true` when it found a breaking change, so the caller can set the exit
 * code. Throws when the arguments are wrong or a document cannot be read.
 *
 * @example
 * ```ts
 * if (await runDiffCli(['old.json', 'openapi.json'])) process.exitCode = 1
 * ```
 */
export const runDiffCli = async (args: string[]) => {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
  })
  if (values.help) {
    process.stdout.write(HELP)
    return false
  }
  const [oldInput, newInput] = positionals
  if (!oldInput || !newInput || positionals.length > 2) {
    throw new Error(`Expected two documents, got ${positionals.length}.\n\n${HELP}`)
  }
  const changes = diffDocuments(await readDocument(oldInput), await readDocument(newInput))
  const breakingCount = changes.filter(({ breaking }) => breaking).length
  if (values.json) {
    process.stdout.write(`${JSON.stringify(changes, null, 2)}\n`)
  } else {
    const lines = changes.map(formatChange)
    const summary =
      breakingCount > 0
        ? `${breakingCount} breaking change${breakingCount === 1 ? '' : 's'}.`
        : 'No breaking changes.'
    process.stdout.write(`${[...lines, ...(lines.length > 0 ? [''] : []), summary].join('\n')}\n`)
  }
  return breakingCount > 0
}
