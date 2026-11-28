import { ApiPropertyOptional, PickType } from "@nestjs/swagger"
import { Type } from "class-transformer"
import { IsObject, ValidateIf, ValidateNested } from "class-validator"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { ValueFilterProperty } from "@entities/shared/decorators/ValueFilterProperty"
import { QueryFieldsDto } from "@entities/shared/dto/query/queryFields.dto"
import type { ValueFilter } from "@entities/shared/types/ValueFilter"
import { isUndefined } from "@shared/functions/checks/isUndefined"

import {
  SearchCollectionsBodyDto,
  SearchItemsBodyDto,
  SearchSortingBodyDto,
} from "./searchOptions.body"
import { ESearchGroup } from "../types/ESearchGroup"

const isProvided = (_object: unknown, value: unknown) => !isUndefined(value)

class SearchBodyDto extends PickType(QueryFieldsDto, ["search", "cursor"]) {
  @ValueFilterProperty({
    values: Object.values(ESearchGroup),
    description: SWAGGER_DICTIONARY.search.entities,
  })
  entities?: ValueFilter<ESearchGroup>

  @ApiPropertyOptional({ type: SearchItemsBodyDto })
  @ValidateIf(isProvided)
  @Type(() => SearchItemsBodyDto)
  @IsObject()
  @ValidateNested()
  items?: SearchItemsBodyDto

  @ApiPropertyOptional({ type: SearchCollectionsBodyDto })
  @ValidateIf(isProvided)
  @Type(() => SearchCollectionsBodyDto)
  @IsObject()
  @ValidateNested()
  collections?: SearchCollectionsBodyDto

  @ApiPropertyOptional({
    type: SearchSortingBodyDto,
    description: SWAGGER_DICTIONARY.search.sorting,
  })
  @ValidateIf(isProvided)
  @Type(() => SearchSortingBodyDto)
  @IsObject()
  @ValidateNested()
  sorting?: SearchSortingBodyDto
}

export { SearchBodyDto }
