import { AggregationBuilder } from "@infrastructure/database/services/aggregationBuilder"

interface ISiteRatingsStatsUpdate {
  sum: number
  count: number

  isRevisionIncremented?: boolean
}

const createSiteRatingsStatsUpdatePipeline = (
  props: ISiteRatingsStatsUpdate,
) => {
  const { sum, count, isRevisionIncremented = false } = props

  const builder = AggregationBuilder.forUpdate().use(
    {
      $set: {
        createdAt: { $ifNull: ["$createdAt", "$$NOW"] },
        sum: { $add: [{ $ifNull: ["$sum", 0] }, sum] },
        count: { $add: [{ $ifNull: ["$count", 0] }, count] },
      },
    },
    {
      $set: {
        average: {
          $cond: [
            { $gt: ["$count", 0] },
            { $divide: ["$sum", "$count"] },
            null,
          ],
        },
      },
    },
  )

  if (isRevisionIncremented) {
    builder.use({ $set: { revision: { $add: ["$revision", 1] } } })
  }

  return builder.build()
}

export { createSiteRatingsStatsUpdatePipeline }
