import { SWAGGER_DICTIONARY } from "@shared/static/SWAGGER_DICTIONARY"

import { HTTP_STATUS_ERROR_CODES } from "@infrastructure/logger/decorators/AppExceptionFilter"

import type { ICreateSwaggerErrorExampleProps } from "../types/ICreateSwaggerErrorExampleProps"

const createSwaggerErrorExample = (props: ICreateSwaggerErrorExampleProps) => {
  const { status, summary, message } = props

  return {
    summary,
    value: {
      error: {
        code: HTTP_STATUS_ERROR_CODES[status] ?? `HTTP_${status}`,
        message,
        details: null,
        requestId: SWAGGER_DICTIONARY.errorEnvelope.requestIdExample,
      },
    },
  }
}

export { createSwaggerErrorExample }
