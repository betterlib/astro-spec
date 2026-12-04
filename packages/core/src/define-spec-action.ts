import { defineAction } from 'astro:actions'
import { type ActionSpecDetails, attachActionMetadata } from './action-metadata'

/**
 * Documents an action for the OpenAPI document and returns Astro's own `defineAction`, so the
 * action is typed and behaves exactly as without astro-spec.
 *
 * The input schema and `accept` are read from the `defineAction` options. The output schema is
 * not checked against the handler's return type.
 *
 * @example
 * ```ts
 * import { defineSpecAction } from '@astro-spec/openapi/actions'
 * import { z } from 'astro/zod'
 *
 * export const server = {
 *   getUser: defineSpecAction({
 *     summary: 'Get a user by id',
 *     output: z.object({ id: z.string(), name: z.string() }),
 *     errors: ['NOT_FOUND'],
 *   })({
 *     input: z.object({ id: z.string() }),
 *     handler: async ({ id }) => db.user.find(id),
 *   }),
 * }
 * ```
 */
export const defineSpecAction = (details: ActionSpecDetails) =>
  ((options: Parameters<typeof defineAction>[0]) =>
    attachActionMetadata(defineAction(options), {
      ...details,
      accept: options.accept,
      input: options.input,
    })) as typeof defineAction
