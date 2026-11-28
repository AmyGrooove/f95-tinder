import { ApiPropertyOptional, PickType } from "@nestjs/swagger"
import { IsIn, ValidateIf } from "class-validator"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { ECollectionType } from "@entities/collection/schemas/ECollectionType"
import { EItemType } from "@entities/item/schemas/EItemType"
import { ValueFilterProperty } from "@entities/shared/decorators/ValueFilterProperty"
import { QueryFieldsDto } from "@entities/shared/dto/query/queryFields.dto"
import { createSortDto } from "@entities/shared/functions/createSortDto"
import type { ValueFilter } from "@entities/shared/types/ValueFilter"
import { isUndefined } from "@shared/functions/checks/isUndefined"

import { SEARCH_SORTS } from "../static/SEARCH_SORTS"

const isProvided = (_object: unknown, value: unknown) => !isUndefined(value)
const COLLECTION_SOURCES = ["site", "user"] as const

class SearchItemsBodyDto extends PickType(QueryFieldsDto, ["rating"]) {
  @ValueFilterProperty({
    values: Object.values(EItemType),
    description: SWAGGER_DICTIONARY.search.itemTypes,
  })
  types?: ValueFilter<EItemType>

  @ValueFilterProperty({
    description: SWAGGER_DICTIONARY.search.itemTags,
  })
  tags?: ValueFilter<string>
}

class SearchCollectionsBodyDto {
  @ValueFilterProperty({ values: Object.values(ECollectionType) })
  collectionTypes?: ValueFilter<ECollectionType>

  @ApiPropertyOptional({ enum: COLLECTION_SOURCES, type: String })
  @ValidateIf(isProvided)
  @IsIn(COLLECTION_SOURCES)
  source?: (typeof COLLECTION_SOURCES)[number]
}

class SearchSortingBodyDto extends createSortDto(SEARCH_SORTS) {}

export { SearchCollectionsBodyDto, SearchItemsBodyDto, SearchSortingBodyDto }
