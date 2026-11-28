import { isInt } from "@shared/functions/checks/isInt"
import { isNonNegativeSafe } from "@shared/functions/checks/isNonNegativeSafe"

const isNonNegativeSafeInteger = (value: unknown): value is number => {
  return isInt(value) && isNonNegativeSafe(value)
}

export { isNonNegativeSafeInteger }
