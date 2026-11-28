import { isNumber } from "@shared/functions/checks/isNumber"

const isNonNegativeSafe = (value: unknown): value is number => {
  return isNumber(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER
}

export { isNonNegativeSafe }
