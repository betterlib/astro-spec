import { describe, expect, it } from 'vitest'
import { diffDocuments, type OpenApiDocument } from './diff-documents'

const userSchema = {
  type: 'object',
  properties: { id: { type: 'string' }, name: { type: 'string' } },
  required: ['id', 'name'],
}

const base = (): OpenApiDocument & {
  paths: Record<string, Record<string, Record<string, unknown>>>
  components: Record<string, Record<string, unknown>>
} => ({
  paths: {
    '/_actions/user.get': {
      post: {
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
            },
          },
        },
        responses: {
          '200': {
            content: {
              'application/json+devalue': { schema: { $ref: '#/components/schemas/User' } },
            },
          },
          default: { content: { 'application/json': { schema: { type: 'object' } } } },
        },
      },
    },
    '/api/users/{id}': {
      get: {
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { content: { 'application/json': { schema: userSchema } } } },
      },
    },
  },
  components: { schemas: { User: userSchema } },
})

const summary = (changes: ReturnType<typeof diffDocuments>) =>
  changes.map(({ breaking, operation, location, message }) =>
    [breaking ? 'breaking' : 'info', operation, location, message].join(' | '),
  )

describe('diffDocuments', () => {
  it('finds nothing between equal documents', () => {
    expect(diffDocuments(base(), base())).toEqual([])
  })

  it('reports a removed operation as breaking and an added one as information', () => {
    const next = base()
    delete next.paths['/api/users/{id}']
    next.paths['/_actions/ping'] = { post: { responses: {} } }

    expect(summary(diffDocuments(base(), next))).toEqual([
      'breaking | GET /api/users/{id} |  | The operation was removed.',
      'info | POST /_actions/ping |  | The operation was added.',
    ])
  })

  it('compares each document with its own components', () => {
    const next = base()
    next.components.schemas = { User: { ...userSchema, required: ['id'] } }

    expect(summary(diffDocuments(base(), next))).toEqual([
      'breaking | POST /_actions/user.get | response 200 (application/json+devalue).name | Is no longer always present.',
    ])
  })

  it('reports a request body media type that is no longer accepted', () => {
    const next = base()
    const operation = next.paths['/_actions/user.get']?.post as { requestBody: { content: object } }
    operation.requestBody.content = { 'multipart/form-data': { schema: { type: 'object' } } }

    expect(summary(diffDocuments(base(), next))).toEqual([
      'breaking | POST /_actions/user.get | request body (application/json) | This media type was removed.',
    ])
  })

  it('reports a new required parameter and leaves error responses alone', () => {
    const next = base()
    const operation = next.paths['/api/users/{id}']?.get as { parameters: object[] }
    operation.parameters.push({
      name: 'tenant',
      in: 'query',
      required: true,
      schema: { type: 'string' },
    })
    const action = next.paths['/_actions/user.get']?.post as { responses: Record<string, object> }
    action.responses.default = { content: { 'application/json': { schema: { type: 'string' } } } }

    expect(summary(diffDocuments(base(), next))).toEqual([
      'breaking | GET /api/users/{id} | parameter query tenant | Was added as required.',
    ])
  })

  it('stops at a schema that refers to itself', () => {
    const cyclic = (): OpenApiDocument =>
      ({
        paths: {
          '/api/tree': {
            get: {
              responses: {
                '200': {
                  content: {
                    'application/json': { schema: { $ref: '#/components/schemas/Node' } },
                  },
                },
              },
            },
          },
        },
        components: {
          schemas: {
            Node: {
              type: 'object',
              properties: {
                children: { type: 'array', items: { $ref: '#/components/schemas/Node' } },
              },
            },
          },
        },
      }) as OpenApiDocument

    expect(diffDocuments(cyclic(), cyclic())).toEqual([])
  })
})
