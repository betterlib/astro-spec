declare module 'virtual:astro-spec/actions' {
  export const server: Record<string, unknown>
  export const runtime: import('@astro-spec/core').AstroRuntime
}

declare module 'virtual:astro-spec/endpoints' {
  export const pagesDirectory: string
  export const modules: Record<string, Record<string, unknown>>
}

declare module 'virtual:astro-spec/openapi-options' {
  const options: import('./create-openapi-document').DocumentOptions
  export default options
}
