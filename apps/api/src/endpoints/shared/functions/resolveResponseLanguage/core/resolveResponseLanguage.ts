import { ELanguage } from "@entities/shared/schemas/ELanguage"

const resolveResponseLanguage = (acceptLanguage?: string): ELanguage => {
  let language = ELanguage.RUSSIAN
  let bestQuality = 0

  for (const preference of acceptLanguage?.split(",") ?? []) {
    const [range, weight] = preference
      .trim()
      .toLowerCase()
      .split(/\s*;\s*/)
    const code = range?.split("-")[0]
    if (code !== ELanguage.RUSSIAN && code !== ELanguage.ENGLISH) {
      continue
    }

    const quality =
      weight === undefined
        ? 1
        : /^q=(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(weight)
          ? Number(weight.slice(2))
          : 0

    if (quality > bestQuality) {
      language = code
      bestQuality = quality
    }
  }

  return language
}

export { resolveResponseLanguage }
