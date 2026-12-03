#!/usr/bin/env node
import { runClientCli } from '@astro-spec/client'
import { runDiffCli } from '@astro-spec/diff'
import packageJson from '../package.json' with { type: 'json' }

const HELP = `Usage: astro-spec COMMAND [OPTIONS]

Commands:
  client  Generate a typed client for Astro Actions from an OpenAPI document
  diff    Exit with status 1 when an OpenAPI document breaks clients of an older one

Run astro-spec COMMAND --help for the options of a command.

  -h, --help     Show this help
  -v, --version  Show the version
`

const [command, ...args] = process.argv.slice(2)

try {
  switch (command) {
    case 'client':
      await runClientCli(args)
      break
    case 'diff':
      if (await runDiffCli(args)) process.exitCode = 1
      break
    case undefined:
    case '-h':
    case '--help':
      process.stdout.write(HELP)
      break
    case '-v':
    case '--version':
      process.stdout.write(`${packageJson.version}\n`)
      break
    default:
      throw new Error(`Unknown command: ${command}\n\n${HELP}`)
  }
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  // diff already uses 1 for a breaking change.
  process.exitCode = command === 'diff' ? 2 : 1
}
