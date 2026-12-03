/**
 * The key under which an endpoint handler carries its astro-spec metadata. It comes from the
 * global symbol registry so that copies of the packages in different bundles agree on it.
 */
export const ENDPOINT_METADATA = Symbol.for('astro-spec.endpoint')

/** Documentation for one endpoint handler, given to `defineEndpoint`. */
export type EndpointSpecDetails = {
  summary?: string
  description?: string
  deprecated?: boolean
  tags?: string[]
  /** Defaults to the method and path, such as `GET /api/users/{id}`. */
  operationId?: string
  /** The error statuses the handler can respond with, each with a description. */
  errors?: Record<number, string>
}

export type EndpointMetadata = EndpointSpecDetails & {
  accept?: 'json' | 'form'
  params?: object
  query?: object
  input?: object
  output?: object
}

export const attachEndpointMetadata = <T extends object>(handler: T, metadata: EndpointMetadata) =>
  Object.assign(handler, { [ENDPOINT_METADATA]: metadata })

export const readEndpointMetadata = (value: unknown): EndpointMetadata | undefined =>
  (value as { [ENDPOINT_METADATA]?: EndpointMetadata } | null | undefined)?.[ENDPOINT_METADATA]
