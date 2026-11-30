import { ELanguage } from "@entities/shared/schemas/ELanguage"
import type { LanguageText } from "@entities/shared/schemas/languageText.schema"

const mapLanguageText = (
  text: Partial<LanguageText> | null | undefined,
  language: ELanguage,
) => {
  const fallback =
    language === ELanguage.RUSSIAN ? ELanguage.ENGLISH : ELanguage.RUSSIAN
  const preferred = text?.[language]
  const alternative = text?.[fallback]

  return preferred?.trim()
    ? preferred
    : alternative?.trim()
      ? alternative
      : null
}

export { mapLanguageText }
