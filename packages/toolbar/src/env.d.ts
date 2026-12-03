/// <reference lib="dom" />

declare module 'virtual:astro-spec/actions' {
  export const server: Record<string, unknown>
  export const runtime: import('@astro-spec/core').AstroRuntime
}

declare module 'virtual:astro-spec/toolbar-options' {
  const options: { base: string; trailingSlash: 'always' | 'never' | 'ignore' }
  export default options
}
