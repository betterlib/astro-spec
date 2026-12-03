import type { ActionErrorCode } from 'astro:actions'

/**
 * The key under which an action carries its astro-spec metadata.
 *
 * It comes from the global symbol registry because the Vite plugin attaches metadata from
 * generated code that cannot import this module.
 */
export const ACTION_METADATA = Symbol.for('astro-spec.action')

/** Documentation for one action, passed to `defineSpecAction`. */
export type ActionSpecDetails = {
  summary?: string
  description?: string
  deprecated?: boolean
  /** Overrides the tag, which defaults to the first segment of a nested action's name. */
  tags?: string[]
  /** A Zod schema for the value the handler returns. */
  output?: object
  /** The `ActionError` codes the handler can throw. */
  errors?: ActionErrorCode[]
}

export type ActionMetadata = ActionSpecDetails & {
  accept?: 'json' | 'form'
  input?: object
}

export const attachActionMetadata = <T extends object>(action: T, metadata: ActionMetadata) =>
  Object.assign(action, { [ACTION_METADATA]: metadata })

export const readActionMetadata = (action: object): ActionMetadata | undefined =>
  (action as { [ACTION_METADATA]?: ActionMetadata })[ACTION_METADATA]
