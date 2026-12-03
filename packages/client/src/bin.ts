#!/usr/bin/env node
import { runClientCli } from './run-client-cli'

try {
  await runClientCli(process.argv.slice(2))
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
}
