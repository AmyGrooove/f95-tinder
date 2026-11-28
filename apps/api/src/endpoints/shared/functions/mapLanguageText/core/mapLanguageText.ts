import type { LanguageText } from "@entities/shared/schemas/languageText.schema"

const mapLanguageText = (text: Partial<LanguageText> | null | undefined) => {
  return {
    ru: text?.ru ?? null,
    en: text?.en ?? null,
  }
}

export { mapLanguageText }
