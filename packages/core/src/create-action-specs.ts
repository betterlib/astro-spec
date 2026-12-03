import { readActionMetadata } from './action-metadata'
import { collectActions } from './collect-actions'
import { toJsonSchema, type Zod4ToJsonSchema } from './to-json-schema'

/** What the project's Astro version provides, read inside Vite by `virtual:astro-spec/actions`. */
export type AstroRuntime = {
  zod4ToJsonSchema: Zod4ToJsonSchema | undefined
  /** `ActionError.codeToStatus`; the codes and their statuses differ between Astro versions. */
  codeToStatus: (code: string) => number
}

export type ActionSpec = ReturnType<typeof createActionSpecs>[number]

/**
 * Describes every action in the `server` export of `src/actions`.
 *
 * Actions made with `defineSpecAction`, or with `defineAction` while the astro-spec Vite plugin
 * runs, have schemas. Others are listed with their name only.
 */
export const createActionSpecs = (server: Record<string, unknown>, runtime: AstroRuntime) =>
  Array.from(collectActions(server), ({ name, action }) => {
    const metadata = readActionMetadata(action)
    return {
      name,
      accept: metadata?.accept ?? 'json',
      input: metadata?.input && toJsonSchema(metadata.input, 'input', runtime.zod4ToJsonSchema),
      output: metadata?.output && toJsonSchema(metadata.output, 'output', runtime.zod4ToJsonSchema),
      summary: metadata?.summary,
      description: metadata?.description,
      deprecated: metadata?.deprecated ?? false,
      tags: metadata?.tags,
      errors: (metadata?.errors ?? []).map((code) => ({
        code,
        status: runtime.codeToStatus(code),
      })),
    }
  })
