import type { PipelineStage } from "mongoose"

import { ELanguage } from "@entities/shared/schemas/ELanguage"
import { ESort } from "@entities/shared/types/ESort"
import { AggregationBuilder } from "@infrastructure/database/services/aggregationBuilder"
import { isUndefined } from "@shared/functions/checks/isUndefined"

import { COLLECTION_PROGRESS_STATUSES } from "../../static/COLLECTION_PROGRESS_STATUSES"
import type { IReadCollectionContentSliceProps } from "../../types/IReadCollectionContentSliceProps"
import { createCollectionCardItemLookup } from "./createCollectionCardItemLookup"
import { createCollectionCardMetricsLookup } from "./createCollectionCardMetricsLookup"
import { createCollectionViewerItemLookup } from "./createCollectionViewerItemLookup"

const createCollectionContentSlicePipeline = (
  props: IReadCollectionContentSliceProps,
) => {
  const {
    after,
    collectionId,
    groupIds,
    types,
    userId,
    isPersonalFilterApplied,
    limit,
    isGrouped,
    search,
    rating,
    sort,
  } = props
  const isRatingNeededBeforeLimit =
    !isUndefined(rating) || sort?.field === ESort.RATING
  const builder = new AggregationBuilder()
    .match({ collectionId, groupId: { $in: groupIds } })
    .use({ $set: { groupOrder: { $indexOfArray: [groupIds, "$groupId"] } } })

  if (!isUndefined(after)) {
    builder.match({
      $or: [
        { groupOrder: { $gt: after.groupOrder } },
        {
          groupOrder: after.groupOrder,
          position: { $gt: after.position },
        },
        {
          groupOrder: after.groupOrder,
          position: after.position,
          _id: { $gt: after.id },
        },
      ],
    })
  }

  if (isUndefined(sort)) {
    builder.sort({ groupOrder: 1, position: 1, _id: 1 })
  }

  builder.use(createCollectionCardItemLookup(types, search), {
    $unwind: "$item",
  })

  const ratingStages = [
    createCollectionCardMetricsLookup(),
    { $set: { ratingAverage: { $first: "$metrics.ratingAverage" } } },
  ] satisfies PipelineStage[]
  const viewerStages = isUndefined(userId)
    ? []
    : ([
        createCollectionViewerItemLookup(userId),
        { $set: { viewerItem: { $first: "$viewerItem" } } },
      ] satisfies PipelineStage[])

  if (isPersonalFilterApplied) {
    builder.use(...viewerStages)
    builder.match({
      "viewerItem.status": {
        $nin: COLLECTION_PROGRESS_STATUSES,
      },
    })
  }

  if (isRatingNeededBeforeLimit) {
    builder.use(...ratingStages)
  }

  if (!isUndefined(rating)) {
    builder.match({
      ratingAverage: {
        $type: "number",
        ...(!isUndefined(rating.min) && { $gte: rating.min }),
        ...(!isUndefined(rating.max) && { $lte: rating.max }),
      },
    })
  }

  if (!isUndefined(sort)) {
    const { field, direction, language, offset } = sort
    const fallbackLanguage =
      language === ELanguage.RUSSIAN ? ELanguage.ENGLISH : ELanguage.RUSSIAN
    const title = `$item.title.${language}`
    const sortValue =
      field === ESort.TITLE
        ? {
            $cond: [
              { $ne: [{ $trim: { input: { $ifNull: [title, ""] } } }, ""] },
              title,
              `$item.title.${fallbackLanguage}`,
            ],
          }
        : field === ESort.RATING
          ? "$ratingAverage"
          : "$item.releaseDate"

    builder
      .use(
        { $set: { sortValue } },
        {
          $set: {
            hasSortValue: { $ne: [{ $ifNull: ["$sortValue", null] }, null] },
          },
        },
      )
      .sort(
        isGrouped
          ? {
              groupOrder: 1,
              hasSortValue: -1,
              sortValue: direction,
              position: 1,
              _id: 1,
            }
          : {
              hasSortValue: -1,
              sortValue: direction,
              groupOrder: 1,
              position: 1,
              _id: 1,
            },
      )

    if (offset > 0) {
      builder.use({ $skip: offset })
    }
  }

  builder.limit(limit)

  if (!isRatingNeededBeforeLimit) {
    builder.use(...ratingStages)
  }

  if (!isPersonalFilterApplied) {
    builder.use(...viewerStages)
  }

  return builder
    .project({
      groupOrder: 1,
      groupId: 1,
      position: 1,
      note: 1,
      item: 1,
      ratingAverage: 1,
      ratingsCount: { $ifNull: [{ $first: "$metrics.ratingsCount" }, 0] },
      viewerItem: 1,
    })
    .build()
}

export { createCollectionContentSlicePipeline }
