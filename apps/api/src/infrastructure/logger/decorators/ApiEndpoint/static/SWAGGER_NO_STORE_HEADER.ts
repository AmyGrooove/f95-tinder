import type { ApiResponseOptions } from "@nestjs/swagger"

import { SWAGGER_DICTIONARY } from "@shared/static/SWAGGER_DICTIONARY"

const SWAGGER_NO_STORE_HEADER = {
  "Cache-Control": {
    description: SWAGGER_DICTIONARY.headers.cacheControl,
    schema: { type: "string", enum: ["no-store"] },
  },
} satisfies NonNullable<ApiResponseOptions["headers"]>

export { SWAGGER_NO_STORE_HEADER }
