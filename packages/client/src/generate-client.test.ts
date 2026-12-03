import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { ActionSpec } from '@astro-spec/core'
import { createOpenApiDocument } from '@astro-spec/openapi'
import type { OpenAPI3 } from 'openapi-typescript'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { generateClient } from './generate-client'

const spec = (overrides: Partial<ActionSpec> & Pick<ActionSpec, 'name'>): ActionSpec => ({
  accept: 'json',
  input: undefined,
  output: undefined,
  summary: undefined,
  description: undefined,
  deprecated: false,
  tags: undefined,
  errors: [],
  ...overrides,
})

const userSchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    createdAt: { type: 'string', format: 'date-time' },
  },
  required: ['id', 'createdAt'],
}

const document = createOpenApiDocument(
  [
    spec({ name: 'ping' }),
    spec({
      name: 'user.get',
      input: {
        type: 'object',
        properties: { id: { type: 'string' }, since: { type: 'string', format: 'date-time' } },
        required: ['id'],
      },
      output: userSchema,
    }),
    spec({
      name: 'user.create',
      accept: 'form',
      input: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] },
      output: userSchema,
    }),
    spec({ name: 'admin-tools.reset' }),
  ],
  {
    info: { title: 'Test', version: '1.0.0' },
    servers: undefined,
    exclude: [],
    base: '/app',
    trailingSlash: 'always',
  },
) as unknown as OpenAPI3

const usage = `
import { ActionClientError, createClient } from './client'

const client = createClient({ baseUrl: 'https://example.com' })

export const check = async () => {
  const user = await client.user.get.orThrow({ id: '1' })
  const createdAt: Date = user.createdAt
  const { data, error } = await client.user.create({ name: 'Ada' })
  if (error) {
    const known: ActionClientError = error
    return known.code
  }
  const id: string = data.id
  await client.user.create(new FormData())
  await client.ping()
  await client['admin-tools'].reset.orThrow()
  // @ts-expect-error id is required.
  await client.user.get({})
  // @ts-expect-error a date input is sent as JSON, so it is a string.
  await client.user.get({ id: '1', since: new Date() })
  // @ts-expect-error ping takes no input.
  await client.ping({ id: '1' })
  // @ts-expect-error there is no such action.
  await client.user.delete()
  return [createdAt, id]
}
`

// Places the files inside this package so that 'devalue' resolves from its node_modules.
const virtualDirectory = join(fileURLToPath(new URL('.', import.meta.url)), '__virtual__')

// The compiler names files with forward slashes, also on Windows.
const slashes = (path: string) => path.replaceAll('\\', '/')

const typeErrors = (files: Record<string, string>) => {
  const options: ts.CompilerOptions = {
    strict: true,
    exactOptionalPropertyTypes: true,
    noUncheckedIndexedAccess: true,
    noUnusedLocals: true,
    erasableSyntaxOnly: true,
    verbatimModuleSyntax: true,
    noEmit: true,
    skipLibCheck: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.Preserve,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
    types: [],
  }
  const virtualFiles = new Map(
    Object.entries(files).map(([name, text]) => [slashes(join(virtualDirectory, name)), text]),
  )
  const host = ts.createCompilerHost(options)
  const { getSourceFile, fileExists, readFile } = host
  host.fileExists = (fileName) => virtualFiles.has(slashes(fileName)) || fileExists(fileName)
  host.directoryExists = (name) =>
    slashes(name) === slashes(virtualDirectory) || ts.sys.directoryExists(name)
  host.readFile = (fileName) => virtualFiles.get(slashes(fileName)) ?? readFile(fileName)
  host.getSourceFile = (fileName, languageVersion, ...rest) => {
    const text = virtualFiles.get(slashes(fileName))
    return text === undefined
      ? getSourceFile(fileName, languageVersion, ...rest)
      : ts.createSourceFile(fileName, text, languageVersion)
  }
  const program = ts.createProgram([...virtualFiles.keys()], options, host)
  return ts
    .getPreEmitDiagnostics(program)
    .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'))
}

describe('generateClient', () => {
  it('writes a client that type-checks under strict settings and types each action', async () => {
    const source = await generateClient(document)

    expect(typeErrors({ 'client.ts': source, 'usage.ts': usage })).toEqual([])
  }, 30_000)

  it('routes each action to its path, with the base and trailing slash, and its encoding', async () => {
    const source = await generateClient(document)

    expect(source).toContain('"path": "/app/_actions/user.get/"')
    expect(source).toMatch(
      /"user\.create": \{\s*"path": "\/app\/_actions\/user\.create\/",\s*"accept": "form"/,
    )
  })

  it('leaves out paths that are not actions', async () => {
    const withEndpoint = {
      ...document,
      paths: {
        ...document.paths,
        '/api/health': {
          get: { operationId: 'health', responses: { 200: { description: 'OK' } } },
        },
      },
    } as OpenAPI3

    const source = await generateClient(withEndpoint)

    expect(source).not.toContain('"/api/health": {\n    "path"')
    expect(source).not.toMatch(/"health": \{\s*"path"/)
  })
})
