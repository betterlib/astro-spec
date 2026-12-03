export type ReferencePageOptions = {
  title: string
  /** The URL of the OpenAPI document, base path included. */
  specUrl: string
  /** The ES module that exports Scalar's `createApiReference`. */
  scriptUrl: string
  /** Extra Scalar configuration, merged over `{ url: specUrl }`. */
  configuration: Record<string, unknown>
}

// `<` is escaped so a value such as "</script>" cannot end the inline script early.
const toScriptLiteral = (value: unknown) => JSON.stringify(value).replaceAll('<', '\\u003c')

/** The inline module script that mounts Scalar's API Reference on `#app`. */
export const referencePageScript = ({ specUrl, scriptUrl, configuration }: ReferencePageOptions) =>
  `import { createApiReference } from ${toScriptLiteral(scriptUrl)}
createApiReference('#app', ${toScriptLiteral({ url: specUrl, ...configuration })})`
