import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"

import { USER_ITEM_REQUEST_ERRORS } from "./USER_ITEM_REQUEST_ERRORS"

const USER_ITEM_ERRORS = {
  remove: [
    ...USER_ITEM_REQUEST_ERRORS.common,
    USER_ITEM_REQUEST_ERRORS.entryNotFound,
  ],
  update: [
    ...USER_ITEM_REQUEST_ERRORS.common,
    ...USER_ITEM_REQUEST_ERRORS.body,
    { status: 404, description: SWAGGER_DICTIONARY.item.notFound },
    { status: 409, description: SWAGGER_DICTIONARY.userItem.updateConflict },
  ],
  createAttempt: [
    ...USER_ITEM_REQUEST_ERRORS.common,
    ...USER_ITEM_REQUEST_ERRORS.body,
    USER_ITEM_REQUEST_ERRORS.entryNotFound,
    {
      status: 409,
      description: SWAGGER_DICTIONARY.userItem.createAttemptConflict,
    },
  ],
  updateAttempt: [
    ...USER_ITEM_REQUEST_ERRORS.common,
    ...USER_ITEM_REQUEST_ERRORS.body,
    {
      status: 404,
      description: SWAGGER_DICTIONARY.userItem.attemptOrEntryNotFound,
    },
    {
      status: 409,
      description: SWAGGER_DICTIONARY.userItem.updateAttemptConflict,
    },
  ],
}

export { USER_ITEM_ERRORS }
