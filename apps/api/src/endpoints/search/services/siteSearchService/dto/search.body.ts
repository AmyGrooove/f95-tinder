import { ApiPropertyOptional, PickType } from "@nestjs/swagger"
import { Type } from "class-transformer"
import { IsObject, ValidateIf, ValidateNested } from "class-validator"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { QueryFieldsDto } from "@entities/shared/dto/query/queryFields.dto"
import { isUndefined } from "@shared/functions/checks/isUndefined"

import {
  SearchCollectionsBodyDto,
  SearchItemsBodyDto,
  SearchUsersBodyDto,
} from "./searchOptions.body"

const isProvided = (_object: unknown, value: unknown) => !isUndefined(value)

class SearchBodyDto extends PickType(QueryFieldsDto, [
  "search",
  "limit",
  "cursor",
]) {
  @ApiPropertyOptional({
    default: 20,
    description: SWAGGER_DICTIONARY.search.limit,
  })
  declare limit?: QueryFieldsDto["limit"]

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

  @ApiPropertyOptional({ type: SearchUsersBodyDto })
  @ValidateIf(isProvided)
  @Type(() => SearchUsersBodyDto)
  @IsObject()
  @ValidateNested()
  users?: SearchUsersBodyDto
}

export { SearchBodyDto }
