import type { ELanguage } from "@entities/shared/schemas/ELanguage"
import { mapLanguageText } from "@endpoints/shared/functions/mapLanguageText"
import type { Item } from "@entities/item/schemas/item.schema"

const mapItemTitle = (
  item: Pick<Item, "type" | "title">,
  responseLanguage: ELanguage,
) => {
  const { type, title } = item

  return { type, title: mapLanguageText(title, responseLanguage) ?? "" }
}

export { mapItemTitle }
