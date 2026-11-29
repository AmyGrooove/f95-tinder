import { PickType } from "@nestjs/swagger"

import { QueryFieldsDto } from "@entities/shared/dto/query/queryFields.dto"

class ProfileHistoryBodyDto extends PickType(QueryFieldsDto, ["cursor"]) {}

export { ProfileHistoryBodyDto }
