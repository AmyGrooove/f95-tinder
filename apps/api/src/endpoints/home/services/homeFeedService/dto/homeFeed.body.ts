import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { EItemType } from "@entities/item/schemas/EItemType"
import { ValueFilterProperty } from "@entities/shared/decorators/ValueFilterProperty"
import type { ValueFilter } from "@entities/shared/types/ValueFilter"

class HomeFeedBodyDto {
  @ValueFilterProperty({
    values: Object.values(EItemType),
    description: SWAGGER_DICTIONARY.home.feedTypes,
  })
  types?: ValueFilter<EItemType>
}

export { HomeFeedBodyDto }
