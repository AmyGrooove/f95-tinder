import type { Schema } from "mongoose"

import { isFunction } from "@shared/functions/checks/isFunction"
import { isNil } from "@shared/functions/checks/isNil"

import type { IReturnedObject } from "../types/IReturnedObject"

const applyToJsonPlugin = (schema: Schema) => {
  const existingToJsonOptions = schema.get("toJSON")
  const existingTransform = existingToJsonOptions?.transform

  schema.set("toJSON", {
    ...existingToJsonOptions,
    virtuals: true,
    transform: (document, returnedObject: IReturnedObject, options) => {
      const transformedObject = isFunction(existingTransform)
        ? ((existingTransform(document, returnedObject, options) as
            IReturnedObject | undefined) ?? returnedObject)
        : returnedObject

      if (!isNil(transformedObject._id)) {
        transformedObject.id = String(transformedObject._id)
      }

      delete transformedObject._id
      delete transformedObject.__v

      return transformedObject
    },
  })
}

export { applyToJsonPlugin }
