import { Injectable } from "@nestjs/common"

import { ItemRepository } from "@entities/item/services/itemRepository"
import { TagItemRepository } from "@entities/tagItem/services/tagItemRepository"

import { RECOMMENDATION_RANKING_SETTINGS } from "../../../static/RECOMMENDATION_RANKING_SETTINGS"
import type { IReadManualRecommendationCandidatesProps } from "../types/IReadManualRecommendationCandidatesProps"

@Injectable()
class ManualRecommendationCandidatesService {
  constructor(
    private readonly itemRepository: ItemRepository,
    private readonly tagItemRepository: TagItemRepository,
  ) {}

  async readCandidates(props: IReadManualRecommendationCandidatesProps) {
    const { context, query, profile, candidateIds, isRatingRequired } = props
    const { type, filter } = query
    const scores = new Map<string, number>()
    const tags = new Map(
      profile
        .filter(({ itemTypes }) => itemTypes.includes(type))
        .map((tag) => [tag.id.toHexString(), tag]),
    )
    if (tags.size === 0) {
      return { scores, items: [] }
    }

    const interests = [...tags.values()]
      .filter(({ weight }) => weight > 0)
      .sort((left, right) =>
        right.weight === left.weight
          ? left.id.toHexString().localeCompare(right.id.toHexString())
          : right.weight - left.weight,
      )
    const sources =
      interests.length === 0
        ? {}
        : await this.itemRepository.readManualRecommendationItemIds({
            ...filter,
            ...context,
            type,
            isRatingRequired,
            tagIds: interests.map(({ id }) => id),
            limit: Math.floor(
              RECOMMENDATION_RANKING_SETTINGS.manualCandidatesPerType /
                interests.length,
            ),
          })
    const allIds = new Map(
      [
        ...candidateIds,
        ...Object.values(sources).flatMap((pool) => pool.map(({ _id }) => _id)),
      ].map((id) => [id.toHexString(), id]),
    )
    if (allIds.size === 0) {
      return { scores, items: [] }
    }

    const assignments = await this.tagItemRepository.read.findMany(
      {
        item: { $in: [...allIds.values()] },
        tag: { $in: [...tags.values()].map(({ id }) => id) },
        relevanceScore: { $gt: 0 },
      },
      { _id: 0, item: 1, tag: 1, relevanceScore: 1 },
      { lean: true },
    )
    const byItem = new Map<string, typeof assignments>()
    for (const assignment of assignments) {
      const id = assignment.item.toHexString()
      const matches = byItem.get(id) ?? []
      matches.push(assignment)
      byItem.set(id, matches)
    }
    for (const [id, matches] of byItem) {
      const suppressed = new Set(
        matches.flatMap(
          ({ tag }) => tags.get(tag.toHexString())?.ancestorIds ?? [],
        ),
      )
      let total = 0
      let count = 0
      for (const { tag, relevanceScore } of matches) {
        const tagId = tag.toHexString()
        const preference = tags.get(tagId)
        if (preference !== undefined && !suppressed.has(tagId)) {
          total += preference.weight * relevanceScore
          count += 1
        }
      }
      if (count > 0) {
        scores.set(id, total / count)
      }
    }

    const pools = interests.map(({ id }) =>
      (sources[id.toHexString()] ?? [])
        .map(({ _id }) => ({
          item: _id,
          score: scores.get(_id.toHexString()) ?? 0,
        }))
        .filter(({ score }) => score > 0)
        .sort((left, right) => right.score - left.score)
        .values(),
    )
    const items = []
    const seen = new Set<string>()
    let isRoundNonEmpty = true
    while (isRoundNonEmpty) {
      isRoundNonEmpty = false
      for (const pool of pools) {
        for (const { item } of pool) {
          const id = item.toHexString()
          if (!seen.has(id)) {
            seen.add(id)
            items.push(item)
            isRoundNonEmpty = true
            break
          }
        }
      }
    }

    return { scores, items }
  }
}

export { ManualRecommendationCandidatesService }
