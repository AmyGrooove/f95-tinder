import { isArray } from "@shared/functions/checks/isArray"
import { isObject } from "@shared/functions/checks/isObject"

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return isObject(value) && !isArray(value)
}

export { isRecord }
