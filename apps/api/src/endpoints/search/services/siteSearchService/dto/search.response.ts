import {
  ApiExtraModels,
  ApiProperty,
  getSchemaPath,
  PickType,
} from "@nestjs/swagger"

import { EItemType } from "@entities/item/schemas/EItemType"
import { ECollectionType } from "@entities/collection/schemas/ECollectionType"
import { LanguageTextResponseDto } from "@entities/shared/dto/response/languageText.response"
import { EUserItemStatus } from "@entities/userItem/schemas/EUserItemStatus"
import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"

class SearchItemViewerResponseDto {
  @ApiProperty({ enum: EUserItemStatus })
  status: EUserItemStatus

  @ApiProperty({
    oneOf: [{ type: "integer", minimum: 1, maximum: 10 }, { type: "null" }],
  })
  rating: number | null

  @ApiProperty({ type: Boolean })
  isFavorite: boolean
}

@ApiExtraModels(SearchItemViewerResponseDto)
class SearchItemResponseDto {
  @ApiProperty({ type: String })
  itemId: string

  @ApiProperty({ enum: EItemType })
  type: EItemType

  @ApiProperty({ type: LanguageTextResponseDto })
  title: LanguageTextResponseDto

  @ApiProperty({
    type: String,
    nullable: true,
    description: SWAGGER_DICTIONARY.item.posterUrl,
  })
  posterUrl: string | null

  @ApiProperty({
    type: Number,
    minimum: 1,
    maximum: 10,
    nullable: true,
    description: SWAGGER_DICTIONARY.item.rating,
  })
  rating: number | null

  @ApiProperty({
    oneOf: [
      { $ref: getSchemaPath(SearchItemViewerResponseDto) },
      { type: "null" },
    ],
    description: SWAGGER_DICTIONARY.search.viewer,
  })
  viewer: SearchItemViewerResponseDto | null
}

class SearchUserResponseDto {
  @ApiProperty({ type: String })
  userId: string

  @ApiProperty({ type: String })
  username: string

  @ApiProperty({ type: String })
  displayName: string

  @ApiProperty({ type: String, nullable: true })
  avatarUrl: string | null
}

class SearchCollectionAuthorResponseDto extends PickType(
  SearchUserResponseDto,
  ["userId", "displayName", "avatarUrl"],
) {}

class SearchCollectionResponseDto {
  @ApiProperty({ type: String })
  collectionId: string

  @ApiProperty({ enum: ECollectionType })
  type: ECollectionType

  @ApiProperty({ type: LanguageTextResponseDto })
  title: LanguageTextResponseDto

  @ApiProperty({
    type: String,
    nullable: true,
    description: SWAGGER_DICTIONARY.item.posterUrl,
  })
  posterUrl: string | null

  @ApiProperty({ type: SearchCollectionAuthorResponseDto, nullable: true })
  author: SearchCollectionAuthorResponseDto | null

  @ApiProperty({
    type: Boolean,
    description: "Коллекция без пользовательского автора",
  })
  isSiteCollection: boolean

  @ApiProperty({ type: "integer", minimum: 0 })
  itemCount: number

  @ApiProperty({ type: Number, minimum: 1, maximum: 10, nullable: true })
  ratingAverage: number | null
}

class SearchResponseDto {
  @ApiProperty({
    type: [SearchItemResponseDto],
    description: SWAGGER_DICTIONARY.search.items,
  })
  items: SearchItemResponseDto[]

  @ApiProperty({ type: [SearchCollectionResponseDto] })
  collections: SearchCollectionResponseDto[]

  @ApiProperty({ type: [SearchUserResponseDto] })
  users: SearchUserResponseDto[]

  @ApiProperty({ type: String, nullable: true })
  nextCursor: string | null
}

export { SearchResponseDto }
