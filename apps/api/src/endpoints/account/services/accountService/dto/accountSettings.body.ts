import { ApiProperty } from "@nestjs/swagger"
import { IsEnum } from "class-validator"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { ELanguage } from "@entities/shared/schemas/ELanguage"

class AccountSettingsBodyDto {
  @ApiProperty({
    description: SWAGGER_DICTIONARY.account.dto.accountSettingsBody.language,
    enum: ELanguage,
    example: ELanguage.ENGLISH,
  })
  @IsEnum(ELanguage)
  language: ELanguage
}

export { AccountSettingsBodyDto }
