import { EUserItemStatus } from "../../../schemas/EUserItemStatus"

const createCurrentUserItemFilter = () => {
  return {
    $or: [
      { status: { $ne: EUserItemStatus.SKIPPED } },
      { expiresAt: { $gt: new Date() } },
    ],
  }
}

export { createCurrentUserItemFilter }
