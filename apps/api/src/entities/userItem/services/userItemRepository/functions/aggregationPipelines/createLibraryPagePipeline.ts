import type { PipelineStage } from "mongoose"

import { ESort } from "@entities/shared/types/ESort"
import { AggregationBuilder } from "@infrastructure/database/services/aggregationBuilder"
import { isUndefined } from "@shared/functions/checks/isUndefined"
import { escapeRegex } from "@shared/functions/regex/escapeRegex"

import type { IReadLibraryPageProps } from "../../types/ILibraryPage"
import { createLibraryEntryProjection } from "./createLibraryEntryProjection"
import { createLibraryItemStatsLookup } from "./createLibraryItemStatsLookup"
import { createLibraryPageItemLookup } from "./createLibraryPageItemLookup"
import { createLibraryTitleSortStage } from "./createLibraryTitleSortStage"

const createLibraryPagePipeline = (props: IReadLibraryPageProps) => {
  const {
    userId,
    statuses,
    types,
    isFavorite,
    isUnrated = false,
    after,
    search,
    sort,
    direction,
    language,
    offset,
    limit,
    isProgressVisible,
  } = props
  const isTitleSort = sort === ESort.TITLE
  const itemFilter: PipelineStage.Match["$match"] = {
    type: { $in: types },
  }

  if (!isUndefined(search)) {
    const text = { $regex: escapeRegex(search), $options: "i" }

    itemFilter.$or = [
      { "title.ru": text },
      { "title.en": text },
      { aliases: text },
    ]
  }

  const pipeline = new AggregationBuilder()
    .match({
      user: userId,
      status: { $in: statuses },
      ...(!isUndefined(isFavorite) && { isFavorite }),
      ...(isUnrated && { rating: null }),
      ...(!isUndefined(after) && {
        $or: [
          { createdAt: { $lt: after.createdAt } },
          { createdAt: after.createdAt, _id: { $gt: after.id } },
        ],
      }),
    })
    .project({
      item: 1,
      status: 1,
      isFavorite: 1,
      rating: 1,
      createdAt: 1,
      updatedAt: 1,
      ...(isProgressVisible && {
        latestAttempt: { $arrayElemAt: ["$attempts", -1] },
      }),
    })
    .use(createLibraryPageItemLookup(itemFilter), { $unwind: "$visibleItem" })

  if (isTitleSort) {
    pipeline
      .use(createLibraryTitleSortStage(language))
      .sort({ sortTitle: direction, _id: 1 })
  } else if (sort === ESort.RATING) {
    pipeline
      .use({
        $set: { hasRating: { $ne: [{ $ifNull: ["$rating", null] }, null] } },
      })
      .sort({ hasRating: -1, rating: direction, _id: 1 })
  } else {
    pipeline.sort({ [sort]: direction, _id: 1 })
  }

  if (offset > 0) {
    pipeline.use({ $skip: offset })
  }

  return pipeline
    .limit(limit + 1)
    .use(createLibraryItemStatsLookup())
    .project(createLibraryEntryProjection(isProgressVisible))
    .build()
}

export { createLibraryPagePipeline }
