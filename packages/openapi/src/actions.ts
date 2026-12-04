// Action files import this entry, so it must stay free of Node.js APIs: actions also run on
// runtimes such as Cloudflare's workerd.
export type { ActionSpecDetails } from '@astro-spec/core'
export { defineSpecAction } from '@astro-spec/core'
