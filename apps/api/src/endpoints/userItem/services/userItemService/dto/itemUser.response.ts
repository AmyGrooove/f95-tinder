import {
  ApiExtraModels,
  ApiProperty,
  getSchemaPath,
  OmitType,
  PickType,
} from "@nestjs/swagger"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { REGEX } from "@shared/static/REGEX"

import { AttemptResponseDto } from "./attempt.response"
import { UserItemResponseDto } from "./userItem.response"

class ItemUserAttemptResponseDto extends OmitType(AttemptResponseDto, ["id"]) {
  @ApiProperty({ type: String, pattern: REGEX.MONGO_OBJECT_ID.source })
  attemptId: string
}

class ItemUserEntryResponseDto extends PickType(UserItemResponseDto, [
  "status",
  "rating",
  "isFavorite",
  "note",
] as const) {
  @ApiProperty({ type: String, pattern: REGEX.MONGO_OBJECT_ID.source })
  userItemId: string

  @ApiProperty({ type: [ItemUserAttemptResponseDto] })
  attempts: ItemUserAttemptResponseDto[]
}

@ApiExtraModels(ItemUserEntryResponseDto)
class ItemUserResponseDto {
  @ApiProperty({
    oneOf: [
      { $ref: getSchemaPath(ItemUserEntryResponseDto) },
      { type: "null" },
    ],
    description: SWAGGER_DICTIONARY.item.userEntry,
  })
  entry: ItemUserEntryResponseDto | null
}

export { ItemUserResponseDto }
