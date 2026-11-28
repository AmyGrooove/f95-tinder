import { hash } from "bcryptjs"
import { isNonNegativeSafeInteger } from "@shared/functions/checks/isNonNegativeSafeInteger"
import { DICTIONARY } from "@shared/static/DICTIONARY"

const hashValue = async (value: string, rounds = 12) => {
  if (!isNonNegativeSafeInteger(rounds) || rounds <= 0) {
    throw new RangeError(DICTIONARY.security.invalidBcryptRounds)
  }

  return hash(value, rounds)
}

export { hashValue }
