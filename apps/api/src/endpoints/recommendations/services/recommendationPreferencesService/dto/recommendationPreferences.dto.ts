import { ApiProperty } from "@nestjs/swagger"
import { IsMongoId, IsNumber, Max, Min } from "class-validator"

class RecommendationTagPreferenceDto {
  @ApiProperty({
    description: "Идентификатор тега",
    example: "507f1f77bcf86cd799439011",
  })
  @IsMongoId()
  tagId: string

  @ApiProperty({
    description: "Ручной вес тега, 0 сбрасывает настройку",
    minimum: -1,
    maximum: 1,
  })
  @IsNumber()
  @Min(-1)
  @Max(1)
  weight: number
}

export { RecommendationTagPreferenceDto }
