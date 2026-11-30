import { mapLanguageText } from "@endpoints/shared/functions/mapLanguageText"
import {
  BadRequestException,
  HttpException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common"
import { Types } from "mongoose"

import { CollectionRepository } from "@entities/collection/services/collectionRepository"
import { ItemRepository } from "@entities/item/services/itemRepository"
import { EItemType } from "@entities/item/schemas/EItemType"
import { calculateItemRatingScore } from "@entities/itemStats/functions/calculateItemRatingScore"
import { ItemStatsRepository } from "@entities/itemStats/services/itemStatsRepository"
import { ELanguage } from "@entities/shared/schemas/ELanguage"
import { EMediaType } from "@entities/shared/schemas/EMediaType"
import { DICTIONARY } from "@entities/shared/static/DICTIONARY"
import { SiteRatingsStatsRepository } from "@entities/siteStats/services/siteRatingsStatsRepository"
import { UserRepository } from "@entities/user/services/userRepository"
import { UserItemRepository } from "@entities/userItem/services/userItemRepository"
import { COLLECTION_TYPES } from "@entities/collection/schemas/ECollectionType"
import { checkIsSiteCollection } from "@entities/collection/functions/checkIsSiteCollection"
import { AuthService } from "@endpoints/auth/services/authService"
import { mapMediaSources } from "@endpoints/shared/functions/mapMediaSources"
import { resolveMediaUrl } from "@endpoints/shared/functions/resolveMediaUrl"
import { SEARCH_SETTINGS } from "@endpoints/search/static/SEARCH_SETTINGS"
import { CacheService } from "@infrastructure/cache/services/cacheService"
import { CursorService } from "@infrastructure/cache/services/cursorService"
import type { ValueFilter } from "@entities/shared/types/ValueFilter"
import { SearchService } from "@infrastructure/search/services/searchService"
import { StorageService } from "@infrastructure/storage/services/storageService"
import type {
  ISearchDocument,
  ISearchMatch,
} from "@infrastructure/search/services/searchService"
import { ESortDirection } from "@entities/shared/types/ESortDirection"
import { isArray } from "@shared/functions/checks/isArray"
import { isFiniteNumber } from "@shared/functions/checks/isFiniteNumber"
import { isInt } from "@shared/functions/checks/isInt"
import { isNil } from "@shared/functions/checks/isNil"
import { isUndefined } from "@shared/functions/checks/isUndefined"
import { requestContext } from "@shared/functions/context/requestContext"

import type { SearchBodyDto } from "../dto/search.body"
import type { SearchResponseDto } from "../dto/search.response"
import { ESort } from "@entities/shared/types/ESort"
import { ESearchGroup } from "../types/ESearchGroup"
import { SEARCH_SORT_GROUPS } from "../static/SEARCH_SORT_GROUPS"
import type { IReadSearchGroupPageProps } from "../types/IReadSearchGroupPageProps"
import type { ISearchGroupOptions } from "../types/ISearchGroupOptions"
import type { ISearchGroupProps } from "../types/ISearchGroupProps"

type TCollectionRating = Pick<
  SearchResponseDto["collections"][number]["summary"],
  "ratingAverage" | "ratingsCount"
>

@Injectable()
class SiteSearchService {
  constructor(
    private readonly searchService: SearchService,
    private readonly cacheService: CacheService,
    private readonly itemRepository: ItemRepository,
    private readonly userRepository: UserRepository,
    private readonly collectionRepository: CollectionRepository,
    private readonly cursorService: CursorService,
    private readonly authService: AuthService,
    private readonly userItemRepository: UserItemRepository,
    private readonly itemStatsRepository: ItemStatsRepository,
    private readonly storageService: StorageService,
    private readonly siteRatingsStatsRepository: SiteRatingsStatsRepository,
  ) {}

  async search(
    body: SearchBodyDto,
    accessToken?: unknown,
    responseLanguage = ELanguage.RUSSIAN,
  ): Promise<SearchResponseDto> {
    const limit = 10
    const selected = this.selectGroups(body)
    const { sort, direction } = body.sorting ?? {}
    const isLatestRelease =
      selected.includes(ESearchGroup.ITEMS) &&
      sort === ESort.LATEST_RELEASE_DATE

    if (
      sort === ESort.LATEST_RELEASE_DATE &&
      direction === ESortDirection.ASC
    ) {
      throw new BadRequestException(
        DICTIONARY.search.invalidLatestReleaseDirection,
      )
    }

    const options = this.prepareGroups(body)

    try {
      const viewerId = isUndefined(accessToken)
        ? undefined
        : await this.authenticateViewer(accessToken)

      const isItemCandidatePage =
        isLatestRelease || (isUndefined(body.search) && sort === ESort.RATING)
      const scope = [
        "search",
        body.search ?? null,
        limit,
        selected.map((group) => [group, options[group]]),
      ]
      const now = Date.now()
      const position = isUndefined(body.cursor)
        ? [...(isLatestRelease ? [now] : []), ...selected.map(() => 0)]
        : this.cursorService.read({
            cursor: body.cursor,
            scope,
            invalidCursorMessage: DICTIONARY.search.invalidCursor,
            isPosition: (value): value is (number | null)[] => {
              if (
                !isArray(value) ||
                value.length !== selected.length + Number(isLatestRelease)
              ) {
                return false
              }

              const offsets = isLatestRelease ? value.slice(1) : value

              return (
                (!isLatestRelease ||
                  (isInt(value[0]) && value[0] > 0 && value[0] <= now)) &&
                offsets.some((offset) => !isNil(offset)) &&
                offsets.every(
                  (offset, index) =>
                    offset === null ||
                    (isInt(offset) &&
                      offset > 0 &&
                      offset < SEARCH_SETTINGS.maxTotalHits &&
                      ((isItemCandidatePage &&
                        selected[index] === ESearchGroup.ITEMS) ||
                        offset % limit === 0)),
                )
              )
            },
          })
      const cutoff = isLatestRelease ? position[0] : null
      const offsets = new Map(
        selected.map((group, index) => [
          group,
          position[index + Number(isLatestRelease)],
        ]),
      )

      const isAnyGroupActive = selected.some(
        (group) =>
          !isNil(offsets.get(group)) && options[group].isImpossible !== true,
      )

      if (!isAnyGroupActive) {
        return { items: [], collections: [], users: [], nextCursor: null }
      }

      const checkpoint = await this.cacheService.get<number>(
        SEARCH_SETTINGS.checkpointKey,
      )

      if (isNil(checkpoint)) {
        throw new ServiceUnavailableException(DICTIONARY.search.unavailable)
      }

      const [items, collections, users] = await Promise.all([
        this.readGroupPage({
          body,
          limit,
          group: ESearchGroup.ITEMS,
          offset: offsets.get(ESearchGroup.ITEMS),
          props: isNil(cutoff)
            ? options.items
            : {
                ...options.items,
                filter: [
                  ...options.items.filter,
                  `latestReleaseDate <= ${cutoff}`,
                ],
              },
          isCandidatePage: isItemCandidatePage,
          load: (ids) => this.loadItems(ids, responseLanguage),
        }),
        this.readGroupPage({
          body,
          limit,
          group: ESearchGroup.COLLECTIONS,
          offset: offsets.get(ESearchGroup.COLLECTIONS),
          props: options.collections,
          isCandidatePage: false,
          load: (ids) => this.loadCollections(ids, responseLanguage),
        }),
        this.readGroupPage({
          body,
          limit,
          group: ESearchGroup.USERS,
          offset: offsets.get(ESearchGroup.USERS),
          props: options.users,
          isCandidatePage: false,
          load: (ids) => this.loadUsers(ids),
        }),
      ])
      const nextByGroup = {
        items: items.nextOffset,
        collections: collections.nextOffset,
        users: users.nextOffset,
      }
      const nextOffsets = selected.map((group) => nextByGroup[group])
      const nextCursor = nextOffsets.some((offset) => !isNil(offset))
        ? this.cursorService.create({
            scope,
            position: [...(isLatestRelease ? [cutoff] : []), ...nextOffsets],
          })
        : null

      const [itemCards, collectionCards] = await Promise.all([
        this.enrichItemCards(items.cards, viewerId),
        this.enrichCollectionCards(
          collections.cards,
          sort === ESort.RATING ? collections.indexedSummaries : undefined,
        ),
      ])

      return {
        items: itemCards,
        collections: collectionCards,
        users: users.cards.map(({ id, ...card }) => ({ userId: id, ...card })),
        nextCursor,
      }
    } catch (error) {
      if (error instanceof HttpException) {
        throw error
      }

      throw new ServiceUnavailableException(DICTIONARY.search.unavailable, {
        cause: error,
      })
    }
  }

  private selectGroups(props: SearchBodyDto) {
    const { entities, sorting } = props
    const supported = SEARCH_SORT_GROUPS[sorting?.sort ?? ESort.RELEVANCE]

    const included = [...(entities?.allOf ?? []), ...(entities?.anyOf ?? [])]

    return Object.values(ESearchGroup).filter(
      (group) =>
        supported.includes(group) &&
        (included.length === 0 || included.includes(group)) &&
        !(entities?.noneOf ?? []).includes(group),
    )
  }

  private async authenticateViewer(accessToken: unknown) {
    const payload = await this.authService.verifyAccessToken(accessToken)
    const [session, user] = await Promise.all([
      this.authService.getSession(payload),
      this.userRepository.read.findById(payload.sub, { _id: 1 }),
    ])

    if (isNil(session) || isNil(user)) {
      throw new UnauthorizedException(DICTIONARY.auth.unauthorized)
    }

    requestContext.set("userId", payload.sub)
    return user._id
  }

  private prepareGroups(
    body: SearchBodyDto,
  ): Record<ESearchGroup, ISearchGroupOptions> {
    const { items, collections, sorting } = body
    const sort = sorting?.sort ?? ESort.RELEVANCE
    const direction =
      sorting?.direction ??
      (sort === ESort.TITLE || sort === ESort.DISPLAY_NAME
        ? ESortDirection.ASC
        : ESortDirection.DESC)
    const isAscendingRelevance =
      sort === ESort.RELEVANCE && direction === ESortDirection.ASC
    const collectionTypes = collections?.collectionTypes
    const isLatestRelease = sort === ESort.LATEST_RELEASE_DATE
    const types = Object.values(EItemType).filter(
      (type) =>
        (!isLatestRelease || type !== EItemType.GAME) &&
        (items?.types?.allOf ?? []).every((value) => value === type) &&
        (items?.types?.anyOf?.includes(type) ?? true) &&
        !(items?.types?.noneOf ?? []).includes(type),
    )
    const sharedSorts: Partial<Record<ESort, string[]>> = {
      [ESort.TITLE]: [
        `sortTitle.${sorting?.language ?? ELanguage.RUSSIAN}:${direction}`,
        "id:asc",
      ],
      [ESort.UPDATED_AT]: [`updatedAt:${direction}`, "id:asc"],
    }
    const itemSorts = {
      ...sharedSorts,
      [ESort.LATEST_RELEASE_DATE]: ["latestReleaseDate:desc", "id:asc"],
      [ESort.RELEASE_DATE]: [
        "hasReleaseDate:desc",
        `releaseDate:${direction}`,
        "id:asc",
      ],
      [ESort.RATING]: [
        "hasRating:desc",
        `ratingScore:${direction}`,
        "ratingsCount:desc",
        "id:asc",
      ],
    }
    const collectionSorts = {
      ...sharedSorts,
      [ESort.RATING]: [
        "hasRating:desc",
        `ratingAverage:${direction}`,
        "id:asc",
      ],
    }

    return {
      items: {
        filter: this.createItemFilters(items, types, isLatestRelease),
        isImpossible: types.length === 0,
        isAscendingRelevance,
        sort: itemSorts[sort],
      },
      collections: {
        isImpossible: (collectionTypes?.allOf?.length ?? 0) > 1,
        isReadingIndexedCollectionRatings: sort === ESort.RATING,
        filter: [
          ...this.createValueFilters("type", collectionTypes),
          ...(collections?.source === "site"
            ? ["isSiteCollection = true"]
            : []),
          ...(collections?.source === "user"
            ? ["isSiteCollection = false"]
            : []),
        ],
        isAscendingRelevance,
        sort: collectionSorts[sort],
      },
      users: {
        filter: [],
        isAscendingRelevance,
        sort:
          sort === ESort.DISPLAY_NAME
            ? [`sortDisplayName:${direction}`, "id:asc"]
            : undefined,
      },
    }
  }

  private createItemFilters(
    items: SearchBodyDto["items"],
    types: EItemType[],
    isLatestRelease: boolean,
  ) {
    return [
      ...(types.length === Object.values(EItemType).length
        ? []
        : [`type IN ${JSON.stringify(types.sort())}`]),
      ...(isLatestRelease ? ["latestReleaseDate IS NOT NULL"] : []),
      ...this.createValueFilters("tagIds", items?.tags).sort(),
      ...this.createRangeFilters("rating", items?.rating),
    ]
  }

  private validateRange(range?: { min?: number; max?: number }) {
    if (isUndefined(range)) {
      return
    }

    const { min, max } = range
    if (
      (isNil(min) && isNil(max)) ||
      (!isNil(min) && !isNil(max) && min > max)
    ) {
      throw new BadRequestException(DICTIONARY.search.invalidFilters)
    }
  }

  private createRangeFilters(
    attribute: string,
    range?: { min?: number; max?: number },
  ) {
    this.validateRange(range)
    if (isUndefined(range)) {
      return []
    }

    return [
      `${attribute} IS NOT NULL`,
      ...(isNil(range.min) ? [] : [`${attribute} >= ${range.min}`]),
      ...(isNil(range.max) ? [] : [`${attribute} <= ${range.max}`]),
    ]
  }

  private createValueFilters(attribute: string, filter?: ValueFilter<string>) {
    const normalize = (values: readonly string[]) =>
      values.map((value) => value.toLowerCase()).sort()

    return [
      ...normalize(filter?.allOf ?? []).map(
        (value) => `${attribute} = ${JSON.stringify(value)}`,
      ),
      ...(isNil(filter?.anyOf)
        ? []
        : [`${attribute} IN ${JSON.stringify(normalize(filter.anyOf))}`]),
      ...(isNil(filter?.noneOf)
        ? []
        : [`${attribute} NOT IN ${JSON.stringify(normalize(filter.noneOf))}`]),
    ]
  }

  private async readGroupPage<TCard extends { id: string }>(
    page: IReadSearchGroupPageProps<TCard>,
  ) {
    const { body, group, offset, props, isCandidatePage, limit, load } = page
    const indexedSummaries = new Map<string, TCollectionRating>()

    if (isNil(offset) || props.isImpossible === true) {
      return { cards: [], nextOffset: null, indexedSummaries }
    }

    const size = isCandidatePage ? SEARCH_SETTINGS.candidatePageSize : limit
    const hits = await this.searchGroup(
      { body, group, offset, props },
      Math.min(size + 1, SEARCH_SETTINGS.maxTotalHits - offset),
    )
    const ids = hits.slice(0, size).map((hit) => {
      if (props.isReadingIndexedCollectionRatings === true) {
        indexedSummaries.set(hit.id, {
          ratingAverage: hit.ratingAverage ?? null,
          ratingsCount: hit.ratingsCount ?? 0,
        })
      }

      return hit.id
    })
    const cards = await load(ids)
    const visible = cards.slice(0, limit)
    const consumed =
      isCandidatePage && visible.length === limit
        ? ids.indexOf(visible[visible.length - 1].id) + 1
        : ids.length

    return {
      cards: visible,
      nextOffset: consumed < hits.length ? offset + consumed : null,
      indexedSummaries,
    }
  }

  private async searchGroup(
    props: ISearchGroupProps,
    limit: number,
  ): Promise<(ISearchDocument & Partial<TCollectionRating>)[]> {
    const { body, group, offset, props: options } = props

    const index = SEARCH_SETTINGS.indexes[group]
    const query = body.search ?? ""

    if (!options.isAscendingRelevance) {
      const result = await this.searchService.search<
        ISearchDocument & Partial<TCollectionRating>
      >(index, query, {
        filter: options.filter,
        sort: options.sort,
        offset,
        limit,
        attributesToRetrieve:
          options.isReadingIndexedCollectionRatings === true
            ? ["id", "ratingAverage", "ratingsCount"]
            : ["id"],
        matchingStrategy: "last",
      })

      return result.hits
    }

    let ranked: ISearchMatch[] = []

    for await (const batch of this.searchService.iterateMatches({
      index,
      query,
      filter: options.filter,
      batchSize: SEARCH_SETTINGS.batchSize,
    })) {
      if (batch.some((hit) => !isFiniteNumber(hit._rankingScore))) {
        throw new ServiceUnavailableException(DICTIONARY.search.unavailable)
      }

      ranked = [...ranked, ...batch]
        .sort((first, second) => {
          const difference = first._rankingScore - second._rankingScore

          return difference !== 0
            ? difference
            : first.id.localeCompare(second.id)
        })
        .slice(0, offset + limit)
    }

    return ranked.slice(offset)
  }

  private async loadItems(ids: string[], responseLanguage: ELanguage) {
    if (ids.length === 0) {
      return []
    }

    const items = await this.itemRepository.readPosterCardsByIds(
      ids.map((id) => new Types.ObjectId(id)),
    )

    return items.map((item) => ({
      id: String(item._id),
      type: item.type,
      title: mapLanguageText(item.title, responseLanguage) ?? "",
      posterUrl:
        mapMediaSources(item.media, this.storageService)[0]?.src ?? null,
    }))
  }

  private async enrichItemCards(
    cards: Awaited<ReturnType<SiteSearchService["loadItems"]>>,
    viewerId?: Types.ObjectId,
  ): Promise<SearchResponseDto["items"]> {
    if (cards.length === 0) {
      return []
    }

    const itemIds = cards.map(({ id }) => new Types.ObjectId(id))
    const [viewerEntries, stats, siteRatingAverage] = await Promise.all([
      isUndefined(viewerId)
        ? []
        : this.userItemRepository.readCurrentReactions(viewerId, itemIds),
      this.itemStatsRepository.read.findMany(
        { item: { $in: itemIds } },
        { _id: 0, item: 1, ratingAverage: 1, ratingsCount: 1 },
      ),
      this.siteRatingsStatsRepository.readAverage(),
    ])
    const viewerByItemId = new Map(
      viewerEntries.map(({ item, status, rating }) => [
        item.toHexString(),
        { status, rating: rating ?? null },
      ]),
    )
    const statsByItemId = new Map(
      stats.map((entry) => [String(entry.item), entry]),
    )

    return cards.map(({ id, ...card }) => {
      const itemStats = statsByItemId.get(id)

      return {
        itemId: id,
        ...card,
        ratingAverage: calculateItemRatingScore({
          ratingAverage: itemStats?.ratingAverage ?? null,
          ratingsCount: itemStats?.ratingsCount ?? 0,
          siteRatingAverage,
        }),
        viewer: viewerByItemId.get(id) ?? null,
      }
    })
  }

  private async loadCollections(ids: string[], responseLanguage: ELanguage) {
    if (ids.length === 0) {
      return []
    }

    const documents = await this.collectionRepository.read.findMany(
      {
        _id: { $in: ids.map((id) => new Types.ObjectId(id)) },
        deletedAt: null,
        type: { $in: COLLECTION_TYPES },
      },
      { _id: 1, type: 1, title: 1, media: 1, author: 1 },
    )

    return this.orderCards(ids, documents).map((collection) => ({
      id: String(collection._id),
      authorId: collection.author,
      type: collection.type,
      title: mapLanguageText(collection.title, responseLanguage) ?? "",
      posterUrl:
        mapMediaSources(
          (collection.media ?? []).filter(
            (media) => media.type === EMediaType.POSTER,
          ),
          this.storageService,
        )[0]?.src ?? null,
    }))
  }

  private async enrichCollectionCards(
    cards: Awaited<ReturnType<SiteSearchService["loadCollections"]>>,
    indexedSummaries?: ReadonlyMap<string, TCollectionRating>,
  ): Promise<SearchResponseDto["collections"]> {
    if (cards.length === 0) {
      return []
    }

    const collectionIds = cards.map(({ id }) => new Types.ObjectId(id))
    const authorIds = [
      ...new Set(
        cards.flatMap((card) => {
          const { authorId } = card

          return isNil(authorId) ? [] : [authorId.toHexString()]
        }),
      ),
    ].map((id) => new Types.ObjectId(id))
    const [authors, counts, ratings] = await Promise.all([
      authorIds.length === 0
        ? []
        : this.userRepository.read.findMany(
            { _id: { $in: authorIds } },
            { _id: 1, avatar: 1, displayName: 1, username: 1 },
          ),
      this.collectionRepository.readAvailableItemCountsByIds(collectionIds),
      indexedSummaries ??
        this.collectionRepository.readRatingSummariesByIds(collectionIds),
    ])
    const authorsById = new Map(
      authors.map((author) => [String(author._id), author]),
    )
    const countsById = new Map(
      counts.map((count) => {
        const { _id, itemCount } = count

        return [String(_id), itemCount]
      }),
    )

    return cards.map((entry) => {
      const { id, authorId, ...card } = entry

      const author = authorsById.get(String(authorId))
      const rating = ratings.get(id)

      return {
        collectionId: id,
        ...card,
        author: isNil(author)
          ? null
          : {
              userId: String(author._id),
              username: author.username,
              avatarUrl:
                resolveMediaUrl(author.avatar, this.storageService) ?? null,
              displayName: author.displayName,
            },
        isSiteCollection: checkIsSiteCollection(authorId),
        summary: {
          itemCount: countsById.get(id) ?? 0,
          ratingAverage: rating?.ratingAverage ?? null,
          ratingsCount: rating?.ratingsCount ?? 0,
        },
      }
    })
  }

  private async loadUsers(ids: string[]) {
    if (ids.length === 0) {
      return []
    }

    const documents = await this.userRepository.read.findMany(
      { _id: { $in: ids.map((id) => new Types.ObjectId(id)) } },
      { _id: 1, username: 1, displayName: 1, avatar: 1 },
    )

    return this.orderCards(ids, documents).map((user) => ({
      id: String(user._id),
      username: user.username,
      displayName: user.displayName,
      avatarUrl: resolveMediaUrl(user.avatar, this.storageService) ?? null,
    }))
  }

  private orderCards<T extends { _id: Types.ObjectId }>(
    ids: string[],
    documents: T[],
  ) {
    const byId = new Map(
      documents.map((document) => [String(document._id), document]),
    )

    return ids.flatMap((id) => {
      const document = byId.get(id)

      return isNil(document) ? [] : [document]
    })
  }
}

export { SiteSearchService }
