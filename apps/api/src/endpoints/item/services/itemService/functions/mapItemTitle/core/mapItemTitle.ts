import { mapLanguageText } from "@endpoints/shared/functions/mapLanguageText"
import type { Item } from "@entities/item/schemas/item.schema"

const mapItemTitle = (item: Pick<Item, "type" | "title">) => {
  const { type, title } = item

  return { type, title: mapLanguageText(title) }
}

export { mapItemTitle }
