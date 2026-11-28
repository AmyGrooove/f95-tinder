import { ApiProperty } from "@nestjs/swagger"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { EItemType } from "@entities/item/schemas/EItemType"
import { LanguageTextResponseDto } from "@entities/shared/dto/response/languageText.response"
import { USER_ITEM_LIBRARY_STATUSES } from "@entities/userItem/static/USER_ITEM_LIBRARY_STATUSES"
import type { TLibraryStatus } from "@entities/userItem/types/TLibraryStatus"

class RecommendationViewerResponseDto {
  @ApiProperty({ enum: USER_ITEM_LIBRARY_STATUSES, nullable: true })
  status: TLibraryStatus | null

  @ApiProperty({ type: "integer", minimum: 1, maximum: 10, nullable: true })
  rating: number | null
}

class RecommendationCardResponseDto {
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
  ratingAverage: number | null

  @ApiProperty({ type: RecommendationViewerResponseDto })
  viewer: RecommendationViewerResponseDto
}

class RecommendationsResponseDto {
  @ApiProperty({ type: [RecommendationCardResponseDto], maxItems: 20 })
  items: RecommendationCardResponseDto[]

  @ApiProperty({
    type: String,
    nullable: true,
    description: SWAGGER_DICTIONARY.recommendations.nextCursor,
  })
  nextCursor: string | null
}

export { RecommendationsResponseDto }
