import { Inject, Injectable } from "@nestjs/common"
import type { Types } from "mongoose"

import { RecommendationCandidatesService } from "@endpoints/recommendations/services/recommendationCandidatesService"
import { ManualRecommendationCandidatesService } from "@endpoints/recommendations/services/manualRecommendationCandidatesService"
import type { IRecommendationTagPreference } from "@endpoints/recommendations/services/recommendationPreferencesService"
import type {
  IReadRecommendationCandidatesProps,
  IRecommendationCandidateContext,
} from "@endpoints/recommendations/services/recommendationCandidatesService"
import { isUndefined } from "@shared/functions/checks/isUndefined"

import { FALLBACK_RECOMMENDATIONS_SETTINGS } from "../static/FALLBACK_RECOMMENDATIONS_SETTINGS"
import { RECOMMENDATION_RANKING_SETTINGS } from "../../../static/RECOMMENDATION_RANKING_SETTINGS"
import type { IRecommendationSourceCandidate } from "../types/IRecommendationSourceCandidate"

@Injectable()
class FallbackRecommendationsService {
  @Inject(ManualRecommendationCandidatesService)
  private readonly manualService: ManualRecommendationCandidatesService

  constructor(
    private readonly candidatesService: RecommendationCandidatesService,
  ) {}

  async readItemIds(
    context: IRecommendationCandidateContext,
    props: Pick<IReadRecommendationCandidatesProps, "type" | "filter">,
    options: {
      personal?: readonly IRecommendationSourceCandidate[]
      plannedIds?: ReadonlySet<string>
      profile?: readonly IRecommendationTagPreference[]
    } = {},
  ) {
    const {
      personal = [],
      plannedIds = new Set<string>(),
      profile = [],
    } = options

    const { maxItemsPerType, sourceOrder, personalSourceOrder } =
      FALLBACK_RECOMMENDATIONS_SETTINGS
    const query = { ...props, limit: maxItemsPerType }
    const { popular, newReleases } =
      await this.candidatesService.readFallbackItemSources(context, query)

    const manual =
      profile.length === 0
        ? undefined
        : await this.manualService.readCandidates({
            context,
            query: props,
            profile,
            candidateIds: [
              ...popular,
              ...newReleases,
              ...personal.map(({ itemId }) => itemId),
            ],
            isRatingRequired: personal.length === 0,
          })
    const { rankOffset, plannedBonus, manualWeight, manualSlotInterval } =
      RECOMMENDATION_RANKING_SETTINGS
    const rankCandidates = (
      candidates: readonly IRecommendationSourceCandidate[],
    ) =>
      candidates
        .map((candidate) => {
          const { itemId, score, bonus = 0 } = candidate
          const id = itemId.toHexString()
          const baseScore =
            score * (1 + Math.max(bonus, plannedIds.has(id) ? plannedBonus : 0))

          return {
            itemId,
            baseScore,
            score:
              (rankOffset + 1) * baseScore +
              manualWeight * (manual?.scores.get(id) ?? 0),
          }
        })
        .sort((left, right) =>
          right.score === left.score
            ? right.baseScore - left.baseScore
            : right.score - left.score,
        )
        .map((candidate) => {
          const { itemId } = candidate

          return itemId
        })
    const rankBaseCandidates = (ids: Types.ObjectId[]) =>
      plannedIds.size === 0 && (manual?.scores.size ?? 0) === 0
        ? ids
        : rankCandidates(
            ids.map((itemId, index) => ({
              itemId,
              score: 1 / (rankOffset + index + 1),
            })),
          )
    const ranked = {
      personal: rankCandidates(personal),
      popular: rankBaseCandidates(popular),
      newReleases: rankBaseCandidates(newReleases),
    }
    const manualItems = manual?.items ?? []
    const reserved = new Set<string>()
    if (manualItems.length > 0) {
      const baseIds = new Set(
        Object.values(ranked).flatMap((ids) =>
          ids.map((id) => id.toHexString()),
        ),
      )
      let limit = Math.min(
        manualItems.length,
        Math.floor(maxItemsPerType / manualSlotInterval),
      )
      for (const item of manualItems.slice(0, limit)) {
        reserved.add(item.toHexString())
      }
      const reservedIds = [...reserved]
      while (
        limit * manualSlotInterval >
        baseIds.size +
          reservedIds.slice(0, limit).filter((id) => !baseIds.has(id)).length
      ) {
        limit -= 1
      }
      for (const id of reservedIds.slice(limit)) {
        reserved.delete(id)
      }
    }
    const sources = {
      personal: ranked.personal.values(),
      popular: ranked.popular.values(),
      newReleases: ranked.newReleases.values(),
    }
    const pattern = personal.length === 0 ? sourceOrder : personalSourceOrder
    const backupOrder =
      personal.length === 0
        ? (["popular", "newReleases"] as const)
        : (["personal", "newReleases", "popular"] as const)
    const seen = new Set<string>()
    const items: Types.ObjectId[] = []
    const manualCandidates = manualItems
      .filter((id) => reserved.has(id.toHexString()))
      .values()
    const takeNext = (source: IterableIterator<Types.ObjectId>) => {
      for (const itemId of source) {
        const key = itemId.toHexString()

        if (!seen.has(key) && !reserved.has(key)) {
          seen.add(key)

          return itemId
        }
      }

      return undefined
    }

    for (let index = 0; index < maxItemsPerType; index += 1) {
      const source = pattern[index % pattern.length]
      const manualItem =
        (index + 1) % manualSlotInterval === 0
          ? manualCandidates.next().value
          : undefined
      let itemId = manualItem ?? takeNext(sources[source])

      for (const other of backupOrder) {
        if (!isUndefined(itemId)) {
          break
        }
        if (other !== source) {
          itemId = takeNext(sources[other])
        }
      }

      if (isUndefined(itemId)) {
        break
      }

      items.push(itemId)
    }

    return items
  }
}

export { FallbackRecommendationsService }
