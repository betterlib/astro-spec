import type { ActionSpec } from '@astro-spec/core'
import { describe, expect, it } from 'vitest'
import { createOpenApiDocument, type DocumentOptions } from './create-openapi-document'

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
    expect(document.paths['/_actions/user.get'].post).toMatchObject({
      operationId: 'user.get',
      tags: ['user'],
    })
    expect(document.paths['/_actions/ping'].post).not.toHaveProperty('tags')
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
    const { post } = createOpenApiDocument([spec({ name: 'get', input: idSchema })], options).paths[
      '/_actions/get'
    ]

    expect(post.requestBody).toEqual({
      required: true,
      content: { 'application/json': { schema: idSchema } },
    })
    expect(post.responses['400']?.content['application/json'].schema).toEqual({
      $ref: '#/components/schemas/ActionInputError',
    })
  })

  it('sends form input as multipart or URL-encoded form data', () => {
    const { post } = createOpenApiDocument(
      [spec({ name: 'create', accept: 'form', input: idSchema })],
      options,
    ).paths['/_actions/create']

    expect(post.requestBody).toEqual({
      required: true,
      content: {
        'multipart/form-data': { schema: idSchema },
        'application/x-www-form-urlencoded': { schema: idSchema },
      },
    })
  })

  it('requires form data even for a form action without an input schema', () => {
    const { post } = createOpenApiDocument([spec({ name: 'upload', accept: 'form' })], options)
      .paths['/_actions/upload']

    expect(post.requestBody?.required).toBe(true)
    expect(post.requestBody?.content['multipart/form-data']?.schema).toEqual({ type: 'object' })
  })

  it('has no request body or 400 response for a JSON action without input', () => {
    const { post } = createOpenApiDocument([spec({ name: 'ping' })], options).paths[
      '/_actions/ping'
    ]

    expect(post).not.toHaveProperty('requestBody')
    expect(post.responses).not.toHaveProperty('400')
  })

  it('describes the result as devalue, with the output schema when there is one', () => {
    const output = { type: 'string' }
    const document = createOpenApiDocument(
      [spec({ name: 'typed', output }), spec({ name: 'untyped' })],
      options,
    )

    expect(document.paths['/_actions/typed'].post.responses['200'].content).toEqual({
      'application/json+devalue': { schema: output },
    })
    expect(document.paths['/_actions/untyped'].post.responses['200'].content).toEqual({
      'application/json+devalue': { schema: {} },
    })
  })

  it('adds a response per declared error status, merging codes that share one', () => {
    const { responses } = createOpenApiDocument(
      [
        spec({
          name: 'get',
          errors: [
            { code: 'NOT_FOUND', status: 404 },
            { code: 'GONE', status: 410 },
            { code: 'CONTENT_TOO_LARGE', status: 413 },
            { code: 'PAYLOAD_TOO_LARGE', status: 413 },
          ],
        }),
      ],
      options,
    ).paths['/_actions/get'].post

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

    expect(document.paths['/_actions/old'].post).toMatchObject({
      summary: 'Old one',
      description: 'Use new instead.',
      deprecated: true,
      tags: ['legacy'],
    })
    expect(Object.keys(document.paths['/_actions/new'].post)).toEqual(['operationId', 'responses'])
  })

  it('leaves out excluded actions', () => {
    const document = createOpenApiDocument(
      [spec({ name: 'internal.reset' }), spec({ name: 'user.get' })],
      { ...options, exclude: ['internal.*'] },
    )

    expect(Object.keys(document.paths)).toEqual(['/_actions/user.get'])
  })
})
