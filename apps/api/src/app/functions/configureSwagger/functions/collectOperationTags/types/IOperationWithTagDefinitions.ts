import type { API_ENDPOINT_TAGS_EXTENSION } from "@infrastructure/logger/decorators/ApiEndpoint"
import type { TApiEndpointTag } from "@infrastructure/logger/decorators/ApiEndpoint"

interface IOperationWithTagDefinitions {
  [API_ENDPOINT_TAGS_EXTENSION]: TApiEndpointTag[]
}

export type { IOperationWithTagDefinitions }
