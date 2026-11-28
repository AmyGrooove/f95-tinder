import { createHash, randomUUID } from "node:crypto"

import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  Optional,
} from "@nestjs/common"
import type { OnApplicationBootstrap } from "@nestjs/common"
import { Interval } from "@nestjs/schedule"
import { isUUID } from "class-validator"
import { Types } from "mongoose"

import { FallbackRecommendationsService } from "@endpoints/recommendations/services/fallbackRecommendationsService"
import { RecommendationCandidatesService } from "@endpoints/recommendations/services/recommendationCandidatesService"
import { RecommendationPreferencesService } from "@endpoints/recommendations/services/recommendationPreferencesService"
import type {
  IReadRecommendationCandidatesProps,
  IRecommendationCandidateContext,
} from "@endpoints/recommendations/services/recommendationCandidatesService"
import { EItemType } from "@entities/item/schemas/EItemType"
import { ItemRepository } from "@entities/item/services/itemRepository"
import type { IReadEligibleRecommendationItemsProps } from "@entities/item/services/itemRepository"
import { calculateItemRatingScore } from "@entities/itemStats/functions/calculateItemRatingScore"
import { RecommendationModelRepository } from "@entities/recommendationModel/services/recommendationModelRepository"
import { DICTIONARY } from "@entities/shared/static/DICTIONARY"
import { CacheService } from "@infrastructure/cache/services/cacheService"
import { CursorService } from "@infrastructure/cache/services/cursorService"
import { isNonNegativeSafeInteger } from "@shared/functions/checks/isNonNegativeSafeInteger"
import { isNil } from "@shared/functions/checks/isNil"
import { isObject } from "@shared/functions/checks/isObject"
import { isString } from "@shared/functions/checks/isString"
import { isUndefined } from "@shared/functions/checks/isUndefined"

import { RECOMMENDATION_RANKING_SETTINGS } from "../../../static/RECOMMENDATION_RANKING_SETTINGS"
import { RecommendationCursorExpiredError } from "../static/errors/RecommendationCursorExpiredError"
import { createFallbackCursorScope } from "../functions/createFallbackCursorScope"
import { decodeRecommendationModel } from "../functions/decodeRecommendationModel"
import { FALLBACK_PAGE_SETTINGS } from "../static/FALLBACK_PAGE_SETTINGS"
import { InvalidRecommendationModelError } from "../static/errors/InvalidRecommendationModelError"
import type { IFallbackCursorPosition } from "../types/IFallbackCursorPosition"
import type { IFallbackSnapshot } from "../types/IFallbackSnapshot"
import type {
  IFindRecommendationsProps,
  TReadRecommendationFeedPageProps,
} from "../types/IFindRecommendationsProps"
import type { TReadRecommendationFeedSources } from "../types/IRecommendationFeedSources"
import type { IRecommendationModel } from "../types/IRecommendationModel"
import type { TFindRecommendationsResult } from "../types/TFindRecommendationsResult"

@Injectable()
class RecommendationsService implements OnApplicationBootstrap {
  @Inject(RecommendationModelRepository)
  private readonly recommendationModelRepository: RecommendationModelRepository

  @Optional()
  @Inject(RecommendationPreferencesService)
  private readonly preferencesService?: RecommendationPreferencesService

  private isModelRefreshEnabled = false
  private workingModel: IRecommendationModel | null = null
  private pendingRefresh: Promise<void> | undefined
  private readonly rejectedVersions = new Set<string>()

  constructor(
    private readonly candidatesService: RecommendationCandidatesService,
    private readonly fallbackService: FallbackRecommendationsService,
    private readonly itemRepository: ItemRepository,
    private readonly cacheService: CacheService,
    private readonly cursorService: CursorService,
  ) {}

  async onApplicationBootstrap() {
    this.isModelRefreshEnabled = true
    await this.refreshWorkingModel()
  }

  @Interval(RECOMMENDATION_RANKING_SETTINGS.modelRefreshIntervalMs)
  async refreshWorkingModel() {
    const refresh = this.pendingRefresh ?? this.readWorkingVersion()
    this.pendingRefresh = refresh
    try {
      await refresh
    } finally {
      if (this.pendingRefresh === refresh) {
        this.pendingRefresh = undefined
      }
    }
  }

  private async readWorkingVersion() {
    try {
      for await (const id of this.recommendationModelRepository.readVersionIds()) {
        const versionId = id.toHexString()
        if (versionId === this.workingModel?.id) {
          return
        }
        if (this.rejectedVersions.has(versionId)) {
          continue
        }

        const version = await this.recommendationModelRepository.readVersion(id)
        if (version === null) {
          continue
        }

        try {
          this.workingModel = decodeRecommendationModel(version)
          return
        } catch (error) {
          if (!(error instanceof InvalidRecommendationModelError)) {
            throw error
          }
          this.rejectedVersions.add(versionId)
          Logger.warn(error, RecommendationsService.name)
        }
      }
    } catch (error) {
      Logger.warn(error, RecommendationsService.name)
    }
  }

  async loadLatestModel(
    options: { isInvalidModelIgnored?: boolean } = {},
  ): Promise<IRecommendationModel | null> {
    const { isInvalidModelIgnored = false } = options
    if (isInvalidModelIgnored && this.isModelRefreshEnabled) {
      await this.refreshWorkingModel()

      return this.workingModel
    }

    const document = await this.recommendationModelRepository.readLatest()
    if (isNil(document)) {
      return null
    }

    try {
      return decodeRecommendationModel(document)
    } catch (error) {
      if (
        !isInvalidModelIgnored ||
        !(error instanceof InvalidRecommendationModelError)
      ) {
        throw error
      }

      Logger.warn(error, RecommendationsService.name)
      return null
    }
  }

  async readPopularItemIds(
    accessToken: unknown,
    props: IReadRecommendationCandidatesProps,
  ) {
    const context = await this.candidatesService.prepareContext(accessToken)

    return this.candidatesService.readPopularItemIds(context, props)
  }

  async readNewItemIds(
    accessToken: unknown,
    props: IReadRecommendationCandidatesProps,
  ) {
    const context = await this.candidatesService.prepareContext(accessToken)

    return this.candidatesService.readNewItemIds(context, props)
  }

  async readFallbackItemIds(
    accessToken: unknown,
    filter?: IFindRecommendationsProps["filter"],
  ) {
    const context = await this.candidatesService.prepareContext(accessToken)

    return this.buildItemIds(context, filter)
  }

  async readFallbackItems(
    accessToken: unknown,
    filter?: IFindRecommendationsProps["filter"],
  ) {
    const itemIds = await this.readFallbackItemIds(accessToken, filter)

    return this.itemRepository.readPosterCardsByIds(itemIds)
  }

  readFallbackPage(
    accessToken: unknown,
    props: Pick<IFindRecommendationsProps, "cursor" | "filter" | "limit"> = {},
  ): Promise<TFindRecommendationsResult> {
    return this.readSnapshotPage(accessToken, props, {
      namespace: FALLBACK_PAGE_SETTINGS.namespace,
      readCards: (query) =>
        this.itemRepository.readRecommendationPosterCards(query),
    })
  }

  readFeedPage(
    accessToken: unknown,
    props: TReadRecommendationFeedPageProps,
    readSources: TReadRecommendationFeedSources,
  ) {
    return this.readSnapshotPage(accessToken, props, {
      namespace: FALLBACK_PAGE_SETTINGS.feedNamespace,
      readCards: async (query, context) => {
        const cards = await this.itemRepository.readRecommendationCards(query)

        if (cards.length === 0) {
          return []
        }

        const { siteRatingAverage } =
          context ??
          (await this.candidatesService.prepareContextForViewer(query))

        return cards.map(({ ratingAverage, ratingsCount, ...card }) => ({
          ...card,
          ratingAverage: calculateItemRatingScore({
            ratingAverage,
            ratingsCount,
            siteRatingAverage,
          }),
        }))
      },
      readSources,
    })
  }

  private async readSnapshotPage<TCard>(
    accessToken: unknown,
    props: TReadRecommendationFeedPageProps,
    options: {
      namespace: string
      readCards: (
        props: IReadEligibleRecommendationItemsProps,
        context: IRecommendationCandidateContext | undefined,
      ) => Promise<TCard[]>
      readSources?: TReadRecommendationFeedSources
    },
  ) {
    const { namespace, readCards, readSources } = options
    const {
      cursor,
      filter,
      limit = FALLBACK_PAGE_SETTINGS.defaultPageSize,
    } = props
    const { invalidCursor, invalidLimit } = DICTIONARY.recommendation

    if (limit !== 10 && limit !== 20 && limit !== 50) {
      throw new BadRequestException(invalidLimit)
    }

    const viewer = await this.candidatesService.prepareViewer(accessToken)
    const scope = createFallbackCursorScope({
      viewer,
      limit,
      filter,
      namespace,
    })
    const isFirstPage = isUndefined(cursor)
    const { listId, offset } = isFirstPage
      ? { listId: randomUUID(), offset: 0 }
      : this.cursorService.read({
          cursor,
          scope,
          invalidCursorMessage: invalidCursor,
          isPosition: (value): value is IFallbackCursorPosition =>
            isObject(value) &&
            "listId" in value &&
            isString(value.listId) &&
            isUUID(value.listId, "4") &&
            "offset" in value &&
            isNonNegativeSafeInteger(value.offset) &&
            value.offset > 0 &&
            value.offset % limit === 0,
        })
    const scopeHash = createHash("sha256")
      .update(JSON.stringify(scope))
      .digest("base64url")
    const { ttl } = FALLBACK_PAGE_SETTINGS
    const cacheKey = `${namespace}:${viewer.userId.toHexString()}:${scopeHash}:${listId}`
    const context = isFirstPage
      ? await this.candidatesService.prepareContextForViewer(viewer)
      : undefined
    const snapshot: IFallbackSnapshot | null = isUndefined(context)
      ? await this.cacheService.get<IFallbackSnapshot>(cacheKey)
      : {
          itemIds: (await this.buildItemIds(context, filter, readSources)).map(
            (id) => id.toHexString(),
          ),
        }

    if (isNil(snapshot)) {
      throw new RecommendationCursorExpiredError()
    }

    const { itemIds } = snapshot
    if (!isFirstPage && offset >= itemIds.length) {
      throw new BadRequestException(invalidCursor)
    }

    const nextOffset = offset + limit
    const items = await readCards(
      {
        ...filter,
        ...viewer,
        ids: itemIds
          .slice(offset, nextOffset)
          .map((id) => new Types.ObjectId(id)),
      },
      context,
    )

    if (isFirstPage) {
      await this.cacheService.set(cacheKey, snapshot, ttl)
    }

    const nextCursor =
      nextOffset < itemIds.length
        ? this.cursorService.create({
            scope,
            position: { listId, offset: nextOffset },
          })
        : null

    return { items, count: items.length, nextCursor }
  }

  private async buildItemIds(
    context: IRecommendationCandidateContext,
    filter?: IFindRecommendationsProps["filter"],
    readSources?: TReadRecommendationFeedSources,
  ) {
    const { types, ...candidateFilter } = filter ?? {}
    const selectedTypes = Object.values(EItemType).filter(
      (type) => types?.includes(type) ?? true,
    )
    const [feedSources, profile] = await Promise.all([
      readSources?.(context, selectedTypes),
      readSources === undefined || selectedTypes.length === 0
        ? undefined
        : this.preferencesService?.readProfile(context.userId),
    ])
    const { plannedIds, personalByType } = feedSources ?? {}
    const lists = await Promise.all(
      selectedTypes.map((type) =>
        this.fallbackService.readItemIds(
          context,
          { type, filter: candidateFilter },
          { plannedIds, personal: personalByType?.get(type), profile },
        ),
      ),
    )
    const items: Types.ObjectId[] = []
    const longestListLength = Math.max(0, ...lists.map((list) => list.length))

    for (let index = 0; index < longestListLength; index += 1) {
      for (const list of lists) {
        const itemId = list[index]

        if (!isUndefined(itemId)) {
          items.push(itemId)
        }
      }
    }

    return items
  }
}

export { RecommendationsService }
