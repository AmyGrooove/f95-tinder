import { PickType } from "@nestjs/swagger"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { EItemType } from "@entities/item/schemas/EItemType"
import { ValueFilterProperty } from "@entities/shared/decorators/ValueFilterProperty"
import { QueryFieldsDto } from "@entities/shared/dto/query/queryFields.dto"
import type { ValueFilter } from "@entities/shared/types/ValueFilter"
import { USER_ITEM_LIBRARY_STATUSES } from "@entities/userItem/static/USER_ITEM_LIBRARY_STATUSES"

class RecommendationsBodyDto extends PickType(QueryFieldsDto, ["cursor"]) {
  @ValueFilterProperty({ values: Object.values(EItemType) })
  types?: ValueFilter<EItemType>

  @ValueFilterProperty({
    description: SWAGGER_DICTIONARY.recommendations.statuses,
    values: [...USER_ITEM_LIBRARY_STATUSES, "outside"],
  })
  statuses?: QueryFieldsDto["statuses"]

  @ValueFilterProperty({})
  tags?: ValueFilter<string>
}

export { RecommendationsBodyDto }
