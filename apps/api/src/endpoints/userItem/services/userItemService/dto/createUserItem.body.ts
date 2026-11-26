import { REGEX } from "@shared/static/REGEX"
import { ApiProperty } from "@nestjs/swagger"
import { IsEnum, IsMongoId } from "class-validator"

import { EUserItemStatus } from "@entities/userItem/schemas/EUserItemStatus"

class CreateUserItemBodyDto {
  @ApiProperty({ type: String, pattern: REGEX.MONGO_OBJECT_ID.source })
  @IsMongoId()
  itemId: string

  @ApiProperty({ enum: EUserItemStatus })
  @IsEnum(EUserItemStatus)
  status: EUserItemStatus
}

export { CreateUserItemBodyDto }
