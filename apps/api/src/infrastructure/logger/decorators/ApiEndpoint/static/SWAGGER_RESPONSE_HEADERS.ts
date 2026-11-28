import type { ApiResponseOptions } from "@nestjs/swagger"

import { SWAGGER_DICTIONARY } from "@shared/static/SWAGGER_DICTIONARY"

import { SWAGGER_NO_STORE_HEADER } from "./SWAGGER_NO_STORE_HEADER"

const SWAGGER_RESPONSE_HEADERS = {
  noStore: SWAGGER_NO_STORE_HEADER,
  jsonQuery: {
    ...SWAGGER_NO_STORE_HEADER,
    "Accept-Query": {
      description: SWAGGER_DICTIONARY.headers.acceptQuery,
      schema: { type: "string", enum: ["application/json"] },
    },
  },
  rateLimit: {
    "X-RateLimit-Limit": {
      description: SWAGGER_DICTIONARY.headers.rateLimit,
      schema: { type: "integer", minimum: 1 },
    },
    "X-RateLimit-Remaining": {
      description: SWAGGER_DICTIONARY.headers.rateRemaining,
      schema: { type: "integer", minimum: 0 },
    },
    "X-RateLimit-Reset": {
      description: SWAGGER_DICTIONARY.headers.rateReset,
      schema: { type: "integer", minimum: -1 },
    },
  },
  retryAfter: {
    "Retry-After": {
      description: SWAGGER_DICTIONARY.headers.retryAfter,
      schema: { type: "integer", minimum: -1 },
    },
  },
} satisfies Record<string, NonNullable<ApiResponseOptions["headers"]>>

export { SWAGGER_RESPONSE_HEADERS }
