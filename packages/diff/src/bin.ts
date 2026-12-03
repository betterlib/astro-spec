#!/usr/bin/env node
import { runDiffCli } from './run-diff-cli'

try {
  if (await runDiffCli(process.argv.slice(2))) process.exitCode = 1
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 2
}
