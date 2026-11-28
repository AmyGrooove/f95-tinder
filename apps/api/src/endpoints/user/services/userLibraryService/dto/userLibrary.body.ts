import { ApiPropertyOptional, PickType } from "@nestjs/swagger"
import { Type } from "class-transformer"
import {
  IsBoolean,
  IsObject,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from "class-validator"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { EItemType } from "@entities/item/schemas/EItemType"
import { ValueFilterProperty } from "@entities/shared/decorators/ValueFilterProperty"
import {
  MAX_CURSOR_LENGTH,
  QueryFieldsDto,
} from "@entities/shared/dto/query/queryFields.dto"
import { createSortDto } from "@entities/shared/functions/createSortDto"
import { ESort } from "@entities/shared/types/ESort"
import type { ValueFilter } from "@entities/shared/types/ValueFilter"
import { isUndefined } from "@shared/functions/checks/isUndefined"

const { body } = SWAGGER_DICTIONARY.user.library

class UserLibrarySortingDto extends createSortDto([
  ESort.UPDATED_AT,
  ESort.TITLE,
  ESort.RATING,
]) {}

class UserLibraryBodyDto extends PickType(QueryFieldsDto, [
  "statuses",
  "search",
  "cursor",
]) {
  @ValueFilterProperty({
    values: Object.values(EItemType),
    description: body.types,
  })
  types?: ValueFilter<EItemType>

  @ApiPropertyOptional({
    pattern: "^[A-Za-z0-9_-]+$",
    description: body.cursor,
  })
  @MaxLength(MAX_CURSOR_LENGTH)
  @Matches(/^[A-Za-z0-9_-]+$/)
  declare cursor?: string

  @ApiPropertyOptional({
    type: Boolean,
    description: body.isFavorite,
  })
  @ValidateIf((_object, value: unknown) => !isUndefined(value))
  @IsBoolean()
  isFavorite?: boolean

  @ApiPropertyOptional({
    type: UserLibrarySortingDto,
    description: body.sorting,
  })
  @ValidateIf((_object, value: unknown) => !isUndefined(value))
  @IsObject()
  @Type(() => UserLibrarySortingDto)
  @ValidateNested()
  sorting?: UserLibrarySortingDto
}

export { UserLibraryBodyDto }
