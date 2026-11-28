import {
  ApiExtraModels,
  ApiProperty,
  ApiPropertyOptional,
  getSchemaPath,
} from "@nestjs/swagger"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { ItemUserEntryResponseDto } from "@endpoints/userItem/services/userItemService"
import { EAgeRestriction } from "@entities/item/schemas/EAgeRestriction"
import { EItemType } from "@entities/item/schemas/EItemType"
import { ETagGroup } from "@entities/tag/schemas/ETagGroup"
import { REGEX } from "@shared/static/REGEX"

class ItemLanguageTextResponseDto {
  @ApiProperty({ oneOf: [{ type: "string" }, { type: "null" }] })
  ru: string | null

  @ApiProperty({ oneOf: [{ type: "string" }, { type: "null" }] })
  en: string | null
}

class ItemMediaResponseDto {
  @ApiProperty({ type: [String] })
  posterUrls: string[]

  @ApiProperty({ type: [String] })
  screenshotUrls: string[]

  @ApiProperty({ type: [String] })
  trailerUrls: string[]
}

class ItemTitleResponseDto {
  @ApiProperty({ enum: EItemType })
  type: EItemType

  @ApiProperty({ type: ItemLanguageTextResponseDto })
  title: ItemLanguageTextResponseDto
}

class ItemTagResponseDto {
  @ApiProperty({ type: String, pattern: REGEX.MONGO_OBJECT_ID.source })
  tagId: string

  @ApiProperty({ type: String })
  key: string

  @ApiProperty({
    oneOf: [
      { type: "string", enum: Object.values(ETagGroup) },
      { type: "null" },
    ],
  })
  group: ETagGroup | null

  @ApiProperty({ type: ItemLanguageTextResponseDto })
  name: ItemLanguageTextResponseDto
}

class ItemRelationRoleResponseDto {
  @ApiProperty({ type: String, pattern: REGEX.MONGO_OBJECT_ID.source })
  roleId: string

  @ApiProperty({ type: String })
  key: string

  @ApiProperty({
    type: ItemLanguageTextResponseDto,
    description: SWAGGER_DICTIONARY.item.roleName,
  })
  name: ItemLanguageTextResponseDto
}

class ItemRelationResponseDto extends ItemTitleResponseDto {
  @ApiProperty({ type: String, pattern: REGEX.MONGO_OBJECT_ID.source })
  itemId: string

  @ApiProperty({
    type: String,
    nullable: true,
    description: SWAGGER_DICTIONARY.item.posterUrl,
  })
  posterUrl: string | null

  @ApiProperty({
    type: ItemRelationRoleResponseDto,
    description: SWAGGER_DICTIONARY.item.relatedRole,
  })
  role: ItemRelationRoleResponseDto
}

class ItemMovieResponseDto {
  @ApiProperty({ oneOf: [{ type: "number" }, { type: "null" }] })
  duration: number | null
}

class ItemSeriesResponseDto {
  @ApiProperty({ oneOf: [{ type: "integer", minimum: 1 }, { type: "null" }] })
  episodeCount: number | null

  @ApiProperty({ oneOf: [{ type: "integer", minimum: 0 }, { type: "null" }] })
  releasedEpisodeCount: number | null

  @ApiProperty({ oneOf: [{ type: "number" }, { type: "null" }] })
  episodeDuration: number | null

  @ApiProperty({
    oneOf: [{ type: "string", format: "date-time" }, { type: "null" }],
  })
  lastReleasedEpisodeAt: string | null

  @ApiProperty({
    oneOf: [{ type: "string", format: "date-time" }, { type: "null" }],
  })
  nextEpisodeAt: string | null
}

class ItemGameResponseDto {
  @ApiProperty({ oneOf: [{ type: "number" }, { type: "null" }] })
  mainStoryDuration: number | null

  @ApiProperty({ oneOf: [{ type: "number" }, { type: "null" }] })
  fullCompletionDuration: number | null
}

class ItemStatusCountsResponseDto {
  @ApiProperty({ type: "integer", minimum: 0 })
  planned: number

  @ApiProperty({ type: "integer", minimum: 0 })
  inProgress: number

  @ApiProperty({ type: "integer", minimum: 0 })
  onHold: number

  @ApiProperty({ type: "integer", minimum: 0 })
  completed: number

  @ApiProperty({ type: "integer", minimum: 0 })
  dropped: number
}

class ItemSummaryResponseDto {
  @ApiProperty({
    oneOf: [{ type: "number", minimum: 1, maximum: 10 }, { type: "null" }],
    description: SWAGGER_DICTIONARY.item.rating,
  })
  ratingAverage: number | null

  @ApiProperty({ type: "integer", minimum: 0 })
  ratingsCount: number

  @ApiProperty({ type: "integer", minimum: 0 })
  favoritesCount: number

  @ApiProperty({ type: ItemStatusCountsResponseDto })
  statusCounts: ItemStatusCountsResponseDto
}

@ApiExtraModels(
  ItemMovieResponseDto,
  ItemSeriesResponseDto,
  ItemGameResponseDto,
)
class ItemDetailsResponseDto {
  @ApiProperty({
    oneOf: [{ $ref: getSchemaPath(ItemMovieResponseDto) }, { type: "null" }],
  })
  movie: ItemMovieResponseDto | null

  @ApiProperty({
    oneOf: [{ $ref: getSchemaPath(ItemSeriesResponseDto) }, { type: "null" }],
  })
  series: ItemSeriesResponseDto | null

  @ApiProperty({
    oneOf: [{ $ref: getSchemaPath(ItemGameResponseDto) }, { type: "null" }],
  })
  game: ItemGameResponseDto | null
}

@ApiExtraModels(ItemUserEntryResponseDto)
class ItemResponseDto extends ItemTitleResponseDto {
  @ApiProperty({ type: ItemMediaResponseDto })
  media: ItemMediaResponseDto

  @ApiProperty({ type: ItemLanguageTextResponseDto })
  description: ItemLanguageTextResponseDto

  @ApiProperty({ type: [String] })
  aliases: string[]

  @ApiProperty({
    type: [ItemTagResponseDto],
    description: SWAGGER_DICTIONARY.item.tagsOrder,
  })
  tags: ItemTagResponseDto[]

  @ApiProperty({
    type: [ItemRelationResponseDto],
    description: SWAGGER_DICTIONARY.item.relationsOrder,
  })
  relations: ItemRelationResponseDto[]

  @ApiProperty({
    type: ItemSummaryResponseDto,
    description: SWAGGER_DICTIONARY.item.summary,
  })
  summary: ItemSummaryResponseDto

  @ApiProperty({
    oneOf: [{ type: "string", format: "date-time" }, { type: "null" }],
  })
  releaseDate: string | null

  @ApiProperty({
    oneOf: [
      { type: "string", enum: Object.values(EAgeRestriction) },
      { type: "null" },
    ],
  })
  ageRestriction: EAgeRestriction | null

  @ApiProperty({ type: ItemDetailsResponseDto })
  details: ItemDetailsResponseDto

  @ApiPropertyOptional({
    oneOf: [
      { $ref: getSchemaPath(ItemUserEntryResponseDto) },
      { type: "null" },
    ],
    description: SWAGGER_DICTIONARY.item.viewer,
  })
  viewer?: ItemUserEntryResponseDto | null
}

export { ItemResponseDto }
