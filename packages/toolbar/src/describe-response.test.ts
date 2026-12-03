import { stringify } from 'devalue'
import { describe, expect, it } from 'vitest'
import { describeResponse } from './describe-response'

describe('describeResponse', () => {
  it('decodes a devalue body and shows dates, sets and maps', () => {
    const body = stringify({
      at: new Date('2026-01-02T03:04:05.000Z'),
      tags: new Set(['a']),
      counts: new Map([['x', 1]]),
      missing: undefined,
    })

    const result = describeResponse(200, 'application/json+devalue', body)

    expect(result.ok).toBe(true)
    expect(result.heading).toBe('200 OK')
    expect(JSON.parse(result.text)).toEqual({
      at: { Date: '2026-01-02T03:04:05.000Z' },
      tags: { Set: ['a'] },
      counts: { Map: { x: 1 } },
      missing: 'undefined',
    })
  })

  it('pretty-prints a JSON error body', () => {
    const body = JSON.stringify({ type: 'AstroActionError', code: 'NOT_FOUND', status: 404 })

    const result = describeResponse(404, 'application/json', body)

    expect(result).toMatchObject({ ok: false, heading: '404 Error' })
    expect(result.text).toContain('"code": "NOT_FOUND"')
  })

  it('shows a plain-text body as is', () => {
    expect(describeResponse(404, 'text/plain', 'Not found').text).toBe('Not found')
  })

  it('reports an empty response', () => {
    expect(describeResponse(204, null, '').text).toBe('(no content)')
  })
})
