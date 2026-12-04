import type { ActionSpec, EndpointSpec } from '@astro-spec/core'
import { describe, expect, it } from 'vitest'
import {
  type ActionOperation,
  createOpenApiDocument,
  type DocumentOptions,
} from './create-openapi-document'

const options: DocumentOptions = {
  info: { title: 'Test API', version: '1.2.3' },
  servers: undefined,
  exclude: [],
  base: '/',
  trailingSlash: 'ignore',
}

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

// The document mixes action and endpoint operations; these tests read actions only.
const actionOperation = (document: ReturnType<typeof createOpenApiDocument>, path: string) =>
  document.paths[path]?.post as ActionOperation

const idSchema = { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] }

describe('createOpenApiDocument', () => {
  it('makes each action a POST operation on its /_actions URL', () => {
    const document = createOpenApiDocument(
      [spec({ name: 'ping' }), spec({ name: 'user.get' })],
      options,
    )

    expect(document.openapi).toBe('3.1.0')
    expect(document.info).toEqual({ title: 'Test API', version: '1.2.3' })
    expect(Object.keys(document.paths)).toEqual(['/_actions/ping', '/_actions/user.get'])
    expect(actionOperation(document, '/_actions/user.get')).toMatchObject({
      operationId: 'user.get',
      tags: ['user'],
    })
    expect(actionOperation(document, '/_actions/ping')).not.toHaveProperty('tags')
  })

  it.each([
    [{ base: '/', trailingSlash: 'ignore' }, '/_actions/ping'],
    [{ base: '/docs', trailingSlash: 'never' }, '/docs/_actions/ping'],
    [{ base: '/docs/', trailingSlash: 'always' }, '/docs/_actions/ping/'],
  ] as const)('builds the URL from %o', (routing, path) => {
    const document = createOpenApiDocument([spec({ name: 'ping' })], { ...options, ...routing })

    expect(Object.keys(document.paths)).toEqual([path])
  })

  it('sends JSON input as an application/json body', () => {
    const document = createOpenApiDocument([spec({ name: 'get', input: idSchema })], options)
    const post = actionOperation(document, '/_actions/get')

    expect(post.requestBody).toEqual({
      required: true,
      content: { 'application/json': { schema: idSchema } },
    })
    expect((post.responses as Record<string, unknown>)['400']).toMatchObject({
      content: {
        'application/json': { schema: { $ref: '#/components/schemas/ActionInputError' } },
      },
    })
  })

  it('sends form input as multipart or URL-encoded form data', () => {
    const document = createOpenApiDocument(
      [spec({ name: 'create', accept: 'form', input: idSchema })],
      options,
    )
    const post = actionOperation(document, '/_actions/create')

    expect(post.requestBody).toEqual({
      required: true,
      content: {
        'multipart/form-data': { schema: idSchema },
        'application/x-www-form-urlencoded': { schema: idSchema },
      },
    })
  })

  it('requires form data even for a form action without an input schema', () => {
    const document = createOpenApiDocument([spec({ name: 'upload', accept: 'form' })], options)
    const post = actionOperation(document, '/_actions/upload')

    expect(post.requestBody).toMatchObject({
      required: true,
      content: { 'multipart/form-data': { schema: { type: 'object' } } },
    })
  })

  it('has no request body or 400 response for a JSON action without input', () => {
    const post = actionOperation(
      createOpenApiDocument([spec({ name: 'ping' })], options),
      '/_actions/ping',
    )

    expect(post).not.toHaveProperty('requestBody')
    expect(post.responses).not.toHaveProperty('400')
  })

  it('describes the result as devalue, with the output schema when there is one', () => {
    const output = { type: 'string' }
    const document = createOpenApiDocument(
      [spec({ name: 'typed', output }), spec({ name: 'untyped' })],
      options,
    )

    expect(actionOperation(document, '/_actions/typed').responses['200'].content).toEqual({
      'application/json+devalue': { schema: output },
    })
    expect(actionOperation(document, '/_actions/untyped').responses['200'].content).toEqual({
      'application/json+devalue': { schema: {} },
    })
  })

  it('adds a response per declared error status, merging codes that share one', () => {
    const document = createOpenApiDocument(
      [
        spec({
          name: 'get',
          errors: [
            { code: 'NOT_FOUND', status: 404 },
            { code: 'GONE', status: 410 },
            { code: 'CONTENT_TOO_LARGE', status: 413 },
            // Astro 4's name for 413. The types come from Astro 7, which no longer has it.
            { code: 'PAYLOAD_TOO_LARGE' as ActionSpec['errors'][number]['code'], status: 413 },
          ],
        }),
      ],
      options,
    )
    const { responses } = actionOperation(document, '/_actions/get')

    expect(Object.keys(responses)).toEqual(['200', '404', '410', '413', 'default'])
    expect((responses as Record<string, unknown>)['413']).toEqual({
      description: 'CONTENT_TOO_LARGE, PAYLOAD_TOO_LARGE',
      content: {
        'application/json': {
          schema: {
            allOf: [
              { $ref: '#/components/schemas/ActionError' },
              { properties: { code: { enum: ['CONTENT_TOO_LARGE', 'PAYLOAD_TOO_LARGE'] } } },
            ],
          },
        },
      },
    })
  })

  it('keeps the input error in a 400 response that also has declared codes', () => {
    const document = createOpenApiDocument(
      [spec({ name: 'create', input: idSchema, errors: [{ code: 'BAD_REQUEST', status: 400 }] })],
      options,
    )

    expect(
      (actionOperation(document, '/_actions/create').responses as Record<string, unknown>)['400'],
    ).toEqual({
      description: 'The input did not match the schema. Or: BAD_REQUEST',
      content: {
        'application/json': {
          schema: {
            anyOf: [
              { $ref: '#/components/schemas/ActionInputError' },
              {
                allOf: [
                  { $ref: '#/components/schemas/ActionError' },
                  { properties: { code: { enum: ['BAD_REQUEST'] } } },
                ],
              },
            ],
          },
        },
      },
    })
  })

  it('copies documentation fields and leaves out ones that were not given', () => {
    const document = createOpenApiDocument(
      [
        spec({
          name: 'old',
          summary: 'Old one',
          description: 'Use new instead.',
          deprecated: true,
          tags: ['legacy'],
        }),
        spec({ name: 'new' }),
      ],
      options,
    )

    expect(actionOperation(document, '/_actions/old')).toMatchObject({
      summary: 'Old one',
      description: 'Use new instead.',
      deprecated: true,
      tags: ['legacy'],
    })
    expect(Object.keys(actionOperation(document, '/_actions/new'))).toEqual([
      'operationId',
      'responses',
    ])
  })

  it('leaves out excluded actions', () => {
    const document = createOpenApiDocument(
      [spec({ name: 'internal.reset' }), spec({ name: 'user.get' })],
      { ...options, exclude: ['internal.*'] },
    )

    expect(Object.keys(document.paths)).toEqual(['/_actions/user.get'])
  })
})

const endpoint = (
  overrides: Partial<EndpointSpec> & Pick<EndpointSpec, 'method' | 'path'>,
): EndpointSpec => ({
  operationId: `${overrides.method} ${overrides.path}`,
  summary: undefined,
  description: undefined,
  deprecated: false,
  tags: undefined,
  accept: 'json',
  params: undefined,
  query: undefined,
  input: undefined,
  output: undefined,
  errors: [],
  ...overrides,
})

const operationAt = (
  document: ReturnType<typeof createOpenApiDocument>,
  path: string,
  method: string,
) => (document.paths[path] as Record<string, unknown> | undefined)?.[method]

describe('createOpenApiDocument with endpoints', () => {
  it('adds each endpoint as an operation on its path, after the actions', () => {
    const document = createOpenApiDocument([spec({ name: 'ping' })], options, [
      endpoint({ method: 'GET', path: '/api/users/{id}', summary: 'Get a user' }),
      endpoint({ method: 'DELETE', path: '/api/users/{id}' }),
    ])

    expect(Object.keys(document.paths)).toEqual(['/_actions/ping', '/api/users/{id}'])
    expect(Object.keys(document.paths['/api/users/{id}'] ?? {})).toEqual(['get', 'delete'])
    expect(document.paths['/api/users/{id}']).toMatchObject({
      get: { operationId: 'GET /api/users/{id}', summary: 'Get a user' },
    })
  })

  it('declares path and query parameters, with a string for a path parameter without a schema', () => {
    const document = createOpenApiDocument([], options, [
      endpoint({
        method: 'GET',
        path: '/api/orgs/{org}/users/{id}',
        params: { type: 'object', properties: { id: { type: 'integer' } } },
        query: {
          type: 'object',
          properties: { page: { type: 'integer' }, q: { type: 'string' } },
          required: ['q'],
        },
      }),
    ])

    expect(operationAt(document, '/api/orgs/{org}/users/{id}', 'get')).toMatchObject({
      parameters: [
        { name: 'org', in: 'path', required: true, schema: { type: 'string' } },
        { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
        { name: 'page', in: 'query', schema: { type: 'integer' } },
        { name: 'q', in: 'query', required: true, schema: { type: 'string' } },
      ],
    })
  })

  it('describes the body, the JSON result, input errors and declared error statuses', () => {
    const input = { type: 'object', properties: { name: { type: 'string' } } }
    const output = { type: 'object', properties: { id: { type: 'string' } } }
    const document = createOpenApiDocument([], options, [
      endpoint({
        method: 'POST',
        path: '/api/users',
        input,
        output,
        errors: [{ status: 409, description: 'The name is taken.' }],
      }),
      endpoint({ method: 'PUT', path: '/api/avatar', accept: 'form', input }),
    ])

    expect(operationAt(document, '/api/users', 'post')).toMatchObject({
      requestBody: { required: true, content: { 'application/json': { schema: input } } },
      responses: {
        '200': { content: { 'application/json': { schema: output } } },
        '400': {
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/EndpointInputError' } },
          },
        },
        '409': { description: 'The name is taken.' },
      },
    })
    expect(operationAt(document, '/api/avatar', 'put')).toMatchObject({
      requestBody: { content: { 'multipart/form-data': { schema: input } } },
    })
  })

  it('keeps the input error in a declared 400 response', () => {
    const document = createOpenApiDocument([], options, [
      endpoint({
        method: 'GET',
        path: '/api/search',
        query: { type: 'object', properties: { q: { type: 'string' } } },
        errors: [{ status: 400, description: 'The query is too broad.' }],
      }),
    ])

    expect(operationAt(document, '/api/search', 'get')).toMatchObject({
      responses: {
        '400': {
          description:
            'The params, query or body did not match the schema. Or: The query is too broad.',
          content: {
            'application/json': {
              schema: { anyOf: [{ $ref: '#/components/schemas/EndpointInputError' }, {}] },
            },
          },
        },
      },
    })
  })

  it('has only a bare 200 response for an endpoint without schemas', () => {
    const document = createOpenApiDocument([], options, [
      endpoint({ method: 'GET', path: '/api/health' }),
    ])

    expect(operationAt(document, '/api/health', 'get')).toEqual({
      operationId: 'GET /api/health',
      responses: { '200': { description: 'The value the handler returned.' } },
    })
  })

  it('applies the base and trailing slash, except to paths with a file extension', () => {
    const document = createOpenApiDocument(
      [],
      { ...options, base: '/app/', trailingSlash: 'always' },
      [
        endpoint({ method: 'GET', path: '/api/users' }),
        endpoint({ method: 'GET', path: '/feed.json' }),
        endpoint({ method: 'GET', path: '/' }),
      ],
    )

    expect(Object.keys(document.paths)).toEqual(['/app/api/users/', '/app/feed.json', '/app/'])
  })

  it('leaves out endpoints whose path matches an exclude pattern', () => {
    const document = createOpenApiDocument([], { ...options, exclude: ['/api/internal/*'] }, [
      endpoint({ method: 'GET', path: '/api/internal/stats' }),
      endpoint({ method: 'GET', path: '/api/users' }),
    ])

    expect(Object.keys(document.paths)).toEqual(['/api/users'])
  })
})
