import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { SWAGGER_REQUEST_ERRORS } from "@endpoints/shared/static/SWAGGER_REQUEST_ERRORS"

const USER_ITEM_REQUEST_ERRORS = {
  common: [
    { status: 400, description: SWAGGER_DICTIONARY.common.invalidRequest },
    { status: 401, description: SWAGGER_DICTIONARY.common.unauthorized },
    { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
    { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
  ],
  body: [
    SWAGGER_REQUEST_ERRORS.bodyTooLarge,
    SWAGGER_REQUEST_ERRORS.unsupportedMediaType,
  ],
  entryNotFound: {
    status: 404,
    description: SWAGGER_DICTIONARY.userItem.entryNotFound,
  },
}

export { USER_ITEM_REQUEST_ERRORS }
