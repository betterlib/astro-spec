import { describe, expect, it } from 'vitest'
import { referencePageScript } from './render-reference-page'

const options = {
  title: 'My API',
  specUrl: '/base/openapi.json',
  scriptUrl: 'https://cdn.example/scalar.js',
  configuration: { theme: 'purple' },
}

describe('referencePageScript', () => {
  it('loads Scalar with the document URL and the extra configuration', () => {
    expect(referencePageScript(options)).toBe(
      `import { createApiReference } from "https://cdn.example/scalar.js"
createApiReference('#app', {"url":"/base/openapi.json","theme":"purple"})`,
    )
  })

  it('lets the configuration override the document URL', () => {
    const script = referencePageScript({ ...options, configuration: { url: '/other.json' } })

    expect(script).toContain('{"url":"/other.json"}')
  })

  it('cannot be broken out of by the configuration', () => {
    const script = referencePageScript({
      ...options,
      configuration: { customCss: '</script><script>alert(1)</script>' },
    })

    expect(script).not.toContain('</script>')
    expect(script).toContain('\\u003c/script>')
  })
})
