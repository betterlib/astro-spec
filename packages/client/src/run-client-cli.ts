import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import type { OpenAPI3 } from 'openapi-typescript'
import { generateClient } from './generate-client'

const HELP = `Usage: astro-spec-client [INPUT] --out FILE

Generate a typed client for Astro Actions from an OpenAPI document.

  INPUT           Path or URL of the document (default: openapi.json)
  -o, --out FILE  Where to write the client, such as src/api-client.ts
  -h, --help      Show this help
`

const readDocument = async (input: string) =>
  /^https?:\/\//.test(input)
    ? await (await fetch(input)).text()
    : await readFile(resolve(input), 'utf8')

/**
 * Runs the `astro-spec-client` command with the given arguments, without the node and script
 * paths. Throws when the arguments are wrong or the document cannot be read.
 *
 * @example
 * ```ts
 * await runClientCli(['openapi.json', '--out', 'src/api-client.ts'])
 * ```
 */
export const runClientCli = async (args: string[]) => {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      out: { type: 'string', short: 'o' },
      help: { type: 'boolean', short: 'h' },
    },
  })
  if (values.help) {
    process.stdout.write(HELP)
    return
  }
  if (!values.out) throw new Error(`Missing --out.\n\n${HELP}`)
  if (positionals.length > 1) throw new Error(`Expected one input, got ${positionals.length}.`)
  const input = positionals[0] ?? 'openapi.json'
  const document = JSON.parse(await readDocument(input)) as OpenAPI3
  const out = resolve(values.out)
  await mkdir(dirname(out), { recursive: true })
  await writeFile(out, await generateClient(document))
  process.stdout.write(`Wrote ${values.out} from ${input}\n`)
}
