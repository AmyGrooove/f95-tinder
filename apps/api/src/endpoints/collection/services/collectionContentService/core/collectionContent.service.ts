import { mapLanguageText } from "@endpoints/shared/functions/mapLanguageText"
import { isNonNegativeSafeInteger } from "@shared/functions/checks/isNonNegativeSafeInteger"
import { REGEX } from "@shared/static/REGEX"
import { ELanguage } from "@entities/shared/schemas/ELanguage"
import { EMediaType } from "@entities/shared/schemas/EMediaType"
import { Injectable, NotFoundException } from "@nestjs/common"
import { Types } from "mongoose"

import { CollectionRepository } from "@entities/collection/services/collectionRepository"
import type { CollectionBlock } from "@entities/collection/schemas/collectionBlock.schema"
import { ItemCollectionRepository } from "@entities/itemCollection/services/itemCollectionRepository"
import type { IItemCollectionCard } from "@entities/itemCollection/services/itemCollectionRepository"
import { ECollectionBlockType } from "@entities/collection/schemas/ECollectionBlockType"
import { EItemType } from "@entities/item/schemas/EItemType"
import { calculateItemRatingScore } from "@entities/itemStats/functions/calculateItemRatingScore"
import { SiteRatingsStatsRepository } from "@entities/siteStats/services/siteRatingsStatsRepository"
import { DICTIONARY } from "@entities/shared/static/DICTIONARY"
import { ESort } from "@entities/shared/types/ESort"
import { ESortDirection } from "@entities/shared/types/ESortDirection"
import { CollectionAuthService } from "@endpoints/collection/services/collectionAuthService"
import { mapMediaSources } from "@endpoints/shared/functions/mapMediaSources"
import { ECollectionMode } from "@endpoints/collection/types/ECollectionMode"
import { ECollectionSort } from "@endpoints/collection/types/ECollectionSort"
import { CursorService } from "@infrastructure/cache/services/cursorService"
import { StorageService } from "@infrastructure/storage/services/storageService"
import { isArray } from "@shared/functions/checks/isArray"
import { isInt } from "@shared/functions/checks/isInt"
import { isNil } from "@shared/functions/checks/isNil"
import { isString } from "@shared/functions/checks/isString"
import { isUndefined } from "@shared/functions/checks/isUndefined"

import type { IGetItemCollectionsRequestProps } from "../types/IGetItemCollectionsRequestProps"
import type {
  CollectionGroupItemResponseDto,
  ItemCollectionsResponseDto,
} from "../dto/itemCollections.response"

const COLLECTION_ITEMS_PAGE_SIZE = 20

@Injectable()
class CollectionContentService {
  constructor(
    private readonly collectionRepository: CollectionRepository,
    private readonly itemCollectionRepository: ItemCollectionRepository,
    private readonly collectionAuthService: CollectionAuthService,
    private readonly cursorService: CursorService,
    private readonly storageService: StorageService,
    private readonly siteRatingsStatsRepository: SiteRatingsStatsRepository,
  ) {}

  async getItems(
    props: IGetItemCollectionsRequestProps,
    responseLanguage = ELanguage.RUSSIAN,
  ): Promise<ItemCollectionsResponseDto> {
    const { accessToken, id, query } = props
    const { cursor, types, sorting, mode = ECollectionMode.GROUPED } = query
    const limit = COLLECTION_ITEMS_PAGE_SIZE
    const sort = sorting?.sort ?? ECollectionSort.COLLECTION
    const isGrouped = mode === ECollectionMode.GROUPED
    const isAuthorOrder = sort === ECollectionSort.COLLECTION
    const direction =
      sorting?.direction ??
      (sort === ESort.TITLE ? ESortDirection.ASC : ESortDirection.DESC)
    const language =
      sort === ESort.TITLE
        ? (sorting?.language ?? ELanguage.RUSSIAN)
        : ELanguage.RUSSIAN
    const isDefaultView = isGrouped && isAuthorOrder

    const allTypes = Object.values(EItemType)
    const filteredTypes = types?.length === allTypes.length ? undefined : types
    const userId = isUndefined(accessToken)
      ? undefined
      : await this.collectionAuthService.authenticate(accessToken)
    const isItemStatusFilterApplied =
      !isUndefined(userId) && query.isItemStatusFilteringEnabled === true
    const { collection, groupIds } = await this.getContentContext(id)
    const scope = [
      "collectionItems",
      id.toHexString(),
      collection.version,
      [...(filteredTypes ?? allTypes)].sort(),
      limit,
      userId?.toHexString() ?? null,
      isItemStatusFilterApplied ? "onHold,completed,dropped" : false,
      ...(isDefaultView
        ? []
        : [mode, sort, isAuthorOrder ? null : direction, language]),
    ]
    const after = isAuthorOrder
      ? this.readCursor(cursor, scope, groupIds.length)
      : undefined
    const sortedPosition = isAuthorOrder
      ? undefined
      : this.readSortedCursor(cursor, scope, groupIds.length, limit)
    const offset = sortedPosition?.offset ?? 0
    const metadata =
      query.isMetadataIncluded === true
        ? {
            metadata: {
              label: mapLanguageText(collection.title, responseLanguage) ?? "",
              description: mapLanguageText(
                collection.description,
                responseLanguage,
              ),
            },
          }
        : {}

    const rows = await this.itemCollectionRepository.readContentSlice({
      collectionId: id,
      groupIds,
      after,
      limit: limit + 1,
      types: filteredTypes,
      userId,
      isPersonalFilterApplied: isItemStatusFilterApplied,
      isGrouped,
      sort: isAuthorOrder
        ? undefined
        : {
            field: sort,
            direction: direction === ESortDirection.ASC ? 1 : -1,
            language,
            offset,
          },
    })

    const page = rows.slice(0, limit)
    const last = page.at(-1)
    const nextCursor =
      rows.length > limit && !isUndefined(last)
        ? this.cursorService.create({
            scope,
            position: isAuthorOrder
              ? [last.groupOrder, last.position, last._id.toHexString()]
              : [offset + limit, last.groupOrder],
          })
        : null

    const siteRatingAverage =
      page.length === 0
        ? null
        : await this.siteRatingsStatsRepository.readAverage()
    const response = { nextCursor, ...metadata }

    if (!isGrouped) {
      return {
        ...response,
        blocks: [],
        items: page.map((row) =>
          this.mapItem(row, siteRatingAverage, responseLanguage),
        ),
      }
    }

    const isFiltered = !isUndefined(filteredTypes) || isItemStatusFilterApplied
    const blocks =
      rows.length === 0 && isFiltered
        ? []
        : this.mapBlocks(
            collection.blocks,
            page,
            after?.groupOrder ?? sortedPosition?.groupOrder ?? -1,
            isNil(nextCursor),
            siteRatingAverage,
            responseLanguage,
          )

    return { ...response, blocks }
  }

  private mapBlocks(
    collectionBlocks: readonly CollectionBlock[],
    page: readonly IItemCollectionCard[],
    previousGroupOrder: number,
    isLastPage: boolean,
    siteRatingAverage: number | null,
    responseLanguage: ELanguage,
  ): ItemCollectionsResponseDto["blocks"] {
    const itemsByGroup = new Map<string, CollectionGroupItemResponseDto[]>()
    for (const row of page) {
      const groupId = row.groupId.toHexString()
      const group = itemsByGroup.get(groupId) ?? []
      group.push(this.mapItem(row, siteRatingAverage, responseLanguage))
      itemsByGroup.set(groupId, group)
    }

    const blocks: ItemCollectionsResponseDto["blocks"] = []
    let pendingText: ItemCollectionsResponseDto["blocks"] = []
    let groupOrder = -1
    for (const block of collectionBlocks) {
      if (block.type === ECollectionBlockType.TEXT) {
        if (groupOrder >= previousGroupOrder) {
          pendingText.push({
            type: block.type,
            content: mapLanguageText(block.content, responseLanguage) ?? "",
          })
        }
        continue
      }

      groupOrder += 1
      const group = itemsByGroup.get(block.id.toHexString())
      if (isUndefined(group)) {
        continue
      }

      blocks.push(...pendingText, {
        blockId: block.id.toHexString(),
        type: block.type,
        title: mapLanguageText(block.title, responseLanguage),
        description: mapLanguageText(block.description, responseLanguage),
        items: group,
      })
      pendingText = []
    }
    if (isLastPage) {
      blocks.push(...pendingText)
    }

    return blocks
  }

  private readSortedCursor(
    cursor: string | undefined,
    scope: readonly unknown[],
    groupCount: number,
    limit: number,
  ) {
    if (isUndefined(cursor)) {
      return undefined
    }

    const [offset, groupOrder] = this.cursorService.read({
      cursor,
      scope,
      isPosition: (value): value is [number, number] =>
        isArray(value) &&
        value.length === 2 &&
        isInt(value[0]) &&
        value[0] >= limit &&
        value[0] <= Number.MAX_SAFE_INTEGER - limit &&
        value[0] % limit === 0 &&
        isNonNegativeSafeInteger(value[1]) &&
        value[1] < groupCount,
      invalidCursorMessage: DICTIONARY.collection.invalidItemsCursor,
    })

    return { offset, groupOrder }
  }

  private readCursor(
    cursor: string | undefined,
    scope: readonly unknown[],
    groupCount: number,
  ) {
    if (isUndefined(cursor)) {
      return undefined
    }

    const [groupOrder, position, id] = this.cursorService.read({
      cursor,
      scope,
      isPosition: (value): value is [number, number, string] =>
        isArray(value) &&
        value.length === 3 &&
        isNonNegativeSafeInteger(value[0]) &&
        value[0] < groupCount &&
        isNonNegativeSafeInteger(value[1]) &&
        isString(value[2]) &&
        REGEX.MONGO_OBJECT_ID.test(value[2]),
      invalidCursorMessage: DICTIONARY.collection.invalidItemsCursor,
    })

    return { groupOrder, position, id: new Types.ObjectId(id) }
  }

  private async getContentContext(id: Types.ObjectId) {
    const collection = await this.collectionRepository.findNotDeletedById(id)

    if (isNil(collection)) {
      throw new NotFoundException(DICTIONARY.collection.notFound)
    }

    const groupIds = collection.blocks
      .filter((block) => block.type === ECollectionBlockType.GROUP)
      .map((block) => block.id)

    return { collection, groupIds }
  }

  private mapItem(
    card: IItemCollectionCard,
    siteRatingAverage: number | null,
    responseLanguage: ELanguage,
  ): CollectionGroupItemResponseDto {
    const { viewerItem } = card
    const posters = (card.item.media ?? []).filter(
      (media) => media.type === EMediaType.POSTER,
    )

    return {
      itemId: card.item._id.toHexString(),
      type: card.item.type,
      title: mapLanguageText(card.item.title, responseLanguage) ?? "",
      posterUrl: mapMediaSources(posters, this.storageService)[0]?.src ?? null,
      note: card.note,
      ratingAverage: calculateItemRatingScore({
        ratingAverage: card.ratingAverage ?? null,
        ratingsCount: card.ratingsCount,
        siteRatingAverage,
      }),
      viewer: isNil(viewerItem)
        ? null
        : {
            status: viewerItem.status,
            rating: viewerItem.rating ?? null,
          },
    }
  }
}

export { CollectionContentService }
