import { SWAGGER_DICTIONARY } from "./SWAGGER_DICTIONARY"

const SWAGGER_REQUEST_ERRORS = {
  bodyTooLarge: {
    status: 413,
    description: SWAGGER_DICTIONARY.common.requestBodyTooLarge,
  },
  unsupportedMediaType: {
    status: 415,
    description: SWAGGER_DICTIONARY.common.unsupportedRequestMediaType,
  },
}

export { SWAGGER_REQUEST_ERRORS }
