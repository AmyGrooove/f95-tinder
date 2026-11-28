import { EUserItemStatus } from "@entities/userItem/schemas/EUserItemStatus"

const COLLECTION_PROGRESS_STATUSES = [
  EUserItemStatus.ON_HOLD,
  EUserItemStatus.COMPLETED,
  EUserItemStatus.DROPPED,
]

export { COLLECTION_PROGRESS_STATUSES }
