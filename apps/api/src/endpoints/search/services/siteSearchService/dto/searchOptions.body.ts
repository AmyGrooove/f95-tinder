import {
  ApiPropertyOptional,
  IntersectionType,
  PickType,
} from "@nestjs/swagger"
import { IsIn, ValidateIf } from "class-validator"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { ECollectionType } from "@entities/collection/schemas/ECollectionType"
import { ValueFilterProperty } from "@entities/shared/decorators/ValueFilterProperty"
import { QueryFieldsDto } from "@entities/shared/dto/query/queryFields.dto"
import { createSortDto } from "@entities/shared/functions/createSortDto"
import { ESort } from "@entities/shared/types/ESort"
import type { ValueFilter } from "@entities/shared/types/ValueFilter"
import { ETagGroup } from "@entities/tag/schemas/ETagGroup"
import { isUndefined } from "@shared/functions/checks/isUndefined"

import { ESearchGroup } from "../types/ESearchGroup"

const isProvided = (_object: unknown, value: unknown) => !isUndefined(value)
const COLLECTION_SOURCES = ["site", "user"] as const

class SearchItemsBodyDto extends IntersectionType(
  PickType(QueryFieldsDto, ["types", "rating"]),
  createSortDto([
    ESort.RELEVANCE,
    ESort.RELEASE_DATE,
    ESort.LATEST_RELEASE_DATE,
    ESort.RATING,
  ]),
) {
  @ValueFilterProperty({
    values: Object.values(ESearchGroup),
    description: SWAGGER_DICTIONARY.search.entities,
  })
  entities?: ValueFilter<ESearchGroup>

  @ValueFilterProperty({
    maxGroups: 10,
    description: SWAGGER_DICTIONARY.search.itemTags,
  })
  tags?: ValueFilter<string>[]
}

class SearchCollectionsBodyDto extends createSortDto([
  ESort.RELEVANCE,
  ESort.TITLE,
  ESort.UPDATED_AT,
  ESort.RATING,
]) {
  @ValueFilterProperty({ values: Object.values(ECollectionType) })
  collectionTypes?: ValueFilter<ECollectionType>

  @ValueFilterProperty({
    values: Object.values(ETagGroup),
    description: SWAGGER_DICTIONARY.search.collectionTagGroups,
  })
  tagGroups?: ValueFilter<ETagGroup>

  @ApiPropertyOptional({ enum: COLLECTION_SOURCES, type: String })
  @ValidateIf(isProvided)
  @IsIn(COLLECTION_SOURCES)
  source?: (typeof COLLECTION_SOURCES)[number]
}

class SearchUsersBodyDto extends createSortDto([
  ESort.RELEVANCE,
  ESort.DISPLAY_NAME,
]) {}

export { SearchCollectionsBodyDto, SearchItemsBodyDto, SearchUsersBodyDto }
