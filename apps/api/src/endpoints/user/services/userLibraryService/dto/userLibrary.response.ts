import { ApiExtraModels, ApiProperty, getSchemaPath } from "@nestjs/swagger"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { EItemType } from "@entities/item/schemas/EItemType"
import { LanguageTextResponseDto } from "@entities/shared/dto/response/languageText.response"
import { UserItemProgressResponseDto } from "@entities/userItem/dto/response/userItemProgress.response"
import { EUserItemStatus } from "@entities/userItem/schemas/EUserItemStatus"
import type { TLibraryStatus } from "@entities/userItem/services/userItemRepository"
import { USER_ITEM_LIBRARY_STATUSES } from "@entities/userItem/static/USER_ITEM_LIBRARY_STATUSES"

const { card } = SWAGGER_DICTIONARY.user.library

class UserLibraryProgressResponseDto extends UserItemProgressResponseDto {
  @ApiProperty({
    type: "integer",
    minimum: 0,
    maximum: Number.MAX_SAFE_INTEGER,
    description: card.progressValue,
  })
  declare value: number
}

class UserLibraryViewerResponseDto {
  @ApiProperty({ enum: EUserItemStatus })
  status: EUserItemStatus

  @ApiProperty({
    oneOf: [{ type: "integer", minimum: 1, maximum: 10 }, { type: "null" }],
  })
  rating: number | null
}

class UserLibraryMovieResponseDto {
  @ApiProperty({ type: Number, description: card.movie.duration })
  duration: number
}

class UserLibrarySeriesResponseDto {
  @ApiProperty({
    type: "integer",
    minimum: 1,
    description: card.series.episodeCount,
  })
  episodeCount: number
}

class UserLibraryGameResponseDto {
  @ApiProperty({
    oneOf: [{ type: "number" }, { type: "null" }],
    description: card.game.mainStoryDuration,
  })
  mainStoryDuration: number | null

  @ApiProperty({
    oneOf: [{ type: "number" }, { type: "null" }],
    description: card.game.fullCompletionDuration,
  })
  fullCompletionDuration: number | null
}

@ApiExtraModels(UserLibraryProgressResponseDto)
class UserLibraryOwnerResponseDto {
  @ApiProperty({ enum: USER_ITEM_LIBRARY_STATUSES, description: card.status })
  status: TLibraryStatus

  @ApiProperty({ type: Boolean, description: card.isFavorite })
  isFavorite: boolean

  @ApiProperty({
    oneOf: [{ type: "integer", minimum: 1, maximum: 10 }, { type: "null" }],
    description: card.rating,
  })
  rating: number | null

  @ApiProperty({ type: String, description: card.userItemId })
  userItemId: string

  @ApiProperty({
    oneOf: [
      { $ref: getSchemaPath(UserLibraryProgressResponseDto) },
      { type: "null" },
    ],
    description: card.progress,
  })
  progress: UserLibraryProgressResponseDto | null
}

@ApiExtraModels(
  UserLibraryMovieResponseDto,
  UserLibrarySeriesResponseDto,
  UserLibraryGameResponseDto,
)
class UserLibraryDetailsResponseDto {
  @ApiProperty({
    oneOf: [
      { $ref: getSchemaPath(UserLibraryMovieResponseDto) },
      { type: "null" },
    ],
    description: card.movie.description,
  })
  movie: UserLibraryMovieResponseDto | null

  @ApiProperty({
    oneOf: [
      { $ref: getSchemaPath(UserLibrarySeriesResponseDto) },
      { type: "null" },
    ],
    description: card.series.description,
  })
  series: UserLibrarySeriesResponseDto | null

  @ApiProperty({
    oneOf: [
      { $ref: getSchemaPath(UserLibraryGameResponseDto) },
      { type: "null" },
    ],
    description: card.game.description,
  })
  game: UserLibraryGameResponseDto | null
}

@ApiExtraModels(UserLibraryViewerResponseDto)
class UserLibraryItemResponseDto {
  @ApiProperty({ type: String, description: card.itemId })
  itemId: string

  @ApiProperty({ enum: EItemType })
  type: EItemType

  @ApiProperty({ type: LanguageTextResponseDto })
  title: LanguageTextResponseDto

  @ApiProperty({
    oneOf: [{ type: "string" }, { type: "null" }],
    description: card.posterUrl,
  })
  posterUrl: string | null

  @ApiProperty({ type: UserLibraryOwnerResponseDto, description: card.owner })
  owner: UserLibraryOwnerResponseDto

  @ApiProperty({
    type: UserLibraryDetailsResponseDto,
    description: card.details,
  })
  details: UserLibraryDetailsResponseDto

  @ApiProperty({
    oneOf: [
      { $ref: getSchemaPath(UserLibraryViewerResponseDto) },
      { type: "null" },
    ],
    description: card.viewer,
  })
  viewer: UserLibraryViewerResponseDto | null
}

class UserLibraryResponseDto {
  @ApiProperty({ type: [UserLibraryItemResponseDto], maxItems: 20 })
  items: UserLibraryItemResponseDto[]

  @ApiProperty({ oneOf: [{ type: "string" }, { type: "null" }] })
  nextCursor: string | null
}

export { UserLibraryResponseDto }
