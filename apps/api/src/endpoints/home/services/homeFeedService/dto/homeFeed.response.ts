import { ApiExtraModels, ApiProperty, getSchemaPath } from "@nestjs/swagger"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { LIBRARY_CONTINUE_STATUSES } from "@entities/userItem/static/LIBRARY_CONTINUE_STATUSES"
import { REGEX } from "@shared/static/REGEX"

import { HOME_FEED_BLOCK_ORDER } from "../static/HOME_FEED_BLOCK_ORDER"
import { EHomeFeedBlockType } from "../types/EHomeFeedBlockType"

class HomeFeedFactTextResponseDto {
  @ApiProperty({ oneOf: [{ type: "string" }, { type: "null" }] })
  ru: string | null

  @ApiProperty({ oneOf: [{ type: "string" }, { type: "null" }] })
  en: string | null
}

class HomeFeedFactAuthorResponseDto {
  @ApiProperty({ type: String, pattern: REGEX.MONGO_OBJECT_ID.source })
  userId: string

  @ApiProperty({ type: String })
  displayName: string

  @ApiProperty({ oneOf: [{ type: "string" }, { type: "null" }] })
  avatarUrl: string | null
}

@ApiExtraModels(HomeFeedFactAuthorResponseDto)
class HomeFeedFactResponseDto {
  @ApiProperty({ type: String, enum: [EHomeFeedBlockType.FACT] })
  type: EHomeFeedBlockType.FACT

  @ApiProperty({ type: String, pattern: REGEX.MONGO_OBJECT_ID.source })
  factId: string

  @ApiProperty({ type: HomeFeedFactTextResponseDto })
  text: HomeFeedFactTextResponseDto

  @ApiProperty({
    oneOf: [
      { $ref: getSchemaPath(HomeFeedFactAuthorResponseDto) },
      { type: "null" },
    ],
  })
  author: HomeFeedFactAuthorResponseDto | null
}

class HomeFeedCollectionResponseDto {
  @ApiProperty({ type: String, enum: [EHomeFeedBlockType.COLLECTION] })
  type: EHomeFeedBlockType.COLLECTION

  @ApiProperty({ type: String, pattern: REGEX.MONGO_OBJECT_ID.source })
  collectionId: string
}

@ApiExtraModels(HomeFeedFactResponseDto, HomeFeedCollectionResponseDto)
class HomeFeedResponseDto {
  @ApiProperty({
    type: String,
    format: "date",
    pattern: REGEX.ISO_DATE.source,
    description: SWAGGER_DICTIONARY.home.feedDate,
  })
  dailyFeedDate: string

  @ApiProperty({
    description: SWAGGER_DICTIONARY.home.libraryContinueStatus,
    oneOf: [
      { type: "string", enum: [...LIBRARY_CONTINUE_STATUSES, "none"] },
      { type: "null" },
    ],
  })
  libraryContinueStatus:
    (typeof LIBRARY_CONTINUE_STATUSES)[number] | "none" | null

  @ApiProperty({
    type: "array",
    maxItems: HOME_FEED_BLOCK_ORDER.length,
    uniqueItems: true,
    description: SWAGGER_DICTIONARY.home.feedBlocks,
    items: {
      oneOf: [
        { $ref: getSchemaPath(HomeFeedFactResponseDto) },
        { $ref: getSchemaPath(HomeFeedCollectionResponseDto) },
      ],
      discriminator: {
        propertyName: "type",
        mapping: {
          [EHomeFeedBlockType.FACT]: getSchemaPath(HomeFeedFactResponseDto),
          [EHomeFeedBlockType.COLLECTION]: getSchemaPath(
            HomeFeedCollectionResponseDto,
          ),
        },
      },
    },
  })
  blocks: (HomeFeedFactResponseDto | HomeFeedCollectionResponseDto)[]
}

export { HomeFeedResponseDto }
