import { ApiProperty, OmitType, PickType } from "@nestjs/swagger"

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

export { ItemUserEntryResponseDto }
