import { ELanguage } from "@entities/shared/schemas/ELanguage"
import { Injectable, NotFoundException } from "@nestjs/common"
import { Types } from "mongoose"

import { mapMediaSources } from "@endpoints/shared/functions/mapMediaSources"
import type { Collection } from "@entities/collection/schemas/collection.schema"
import { CollectionRepository } from "@entities/collection/services/collectionRepository"
import { ItemRepository } from "@entities/item/services/itemRepository"
import { EMediaType } from "@entities/shared/schemas/EMediaType"
import { DICTIONARY } from "@entities/shared/static/DICTIONARY"
import { UserRepository } from "@entities/user/services/userRepository"
import { EUserActivityType } from "@entities/userActivity/schemas/EUserActivityType"
import { UserActivityRepository } from "@entities/userActivity/services/userActivityRepository"
import { CursorService } from "@infrastructure/cache/services/cursorService"
import { StorageService } from "@infrastructure/storage/services/storageService"
import { mapLanguageText } from "@endpoints/shared/functions/mapLanguageText"
import { isArray } from "@shared/functions/checks/isArray"
import { isDate } from "@shared/functions/checks/isDate"
import { isInt } from "@shared/functions/checks/isInt"
import { isNil } from "@shared/functions/checks/isNil"
import { isString } from "@shared/functions/checks/isString"
import { isUndefined } from "@shared/functions/checks/isUndefined"
import { REGEX } from "@shared/static/REGEX"

import type { ProfileHistoryBodyDto } from "../dto/profileHistory.body"
import { EProfileHistoryEvent } from "../dto/profileHistory.response"
import type { ProfileHistoryResponseDto } from "../dto/profileHistory.response"

const PROFILE_HISTORY_PAGE_SIZE = 20

interface IReadProfileHistoryProps {
  profileUserId: Types.ObjectId
  body: ProfileHistoryBodyDto
}

@Injectable()
class ProfileHistoryService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly cursorService: CursorService,
    private readonly itemRepository: ItemRepository,
    private readonly storageService: StorageService,
    private readonly activityRepository: UserActivityRepository,
    private readonly collectionRepository: CollectionRepository,
  ) {}

  async readPage(
    { profileUserId, body: { cursor } }: IReadProfileHistoryProps,
    responseLanguage = ELanguage.RUSSIAN,
  ): Promise<ProfileHistoryResponseDto> {
    const limit = PROFILE_HISTORY_PAGE_SIZE
    const profileId = profileUserId.toHexString()
    const profile = await this.userRepository.read.findById(profileId, {
      _id: 1,
    })

    if (isNil(profile)) {
      throw new NotFoundException(DICTIONARY.user.library.notFound)
    }

    const scope = ["accountLibraryHistory", profileId, limit]
    const after = this.readPosition(cursor, scope)
    const entries = await this.activityRepository.readPage({
      userId: profileUserId,
      limit,
      after,
    })
    const page = entries.slice(0, limit)
    const last = page.at(-1)
    const itemIds = new Map<string, Types.ObjectId>()
    const collectionIds = new Map<string, Types.ObjectId>()

    for (const { payload } of page) {
      if ("item" in payload) {
        itemIds.set(payload.item.toHexString(), payload.item)
      } else {
        collectionIds.set(payload.collection.toHexString(), payload.collection)
      }
    }

    const [itemCards, collectionCards] = await Promise.all([
      this.itemRepository.readPosterCardsByIds([...itemIds.values()]),
      collectionIds.size > 0
        ? this.collectionRepository.readPosterCardsByIds([
            ...collectionIds.values(),
          ])
        : [],
    ])
    const itemsById = this.mapCards(itemCards, responseLanguage)
    const collectionsById = this.mapCards(collectionCards, responseLanguage)

    return {
      items: page.map(({ createdAt, type, payload }) => {
        const created = createdAt.toISOString()
        const itemEvent = <T extends object>(
          item: Types.ObjectId,
          change: T,
        ) => {
          const itemId = item.toHexString()
          const card = itemsById.get(itemId)

          return {
            createdAt: created,
            item: {
              itemId,
              title: card?.title ?? null,
              data: change,
              posterUrl: card?.posterUrl ?? null,
            },
          }
        }
        const collectionEvent = <T extends object>(
          collection: Types.ObjectId,
          change: T,
        ) => {
          const collectionId = collection.toHexString()
          const card = collectionsById.get(collectionId)

          return {
            createdAt: created,
            collection: {
              collectionId,
              title: card?.title ?? null,
              data: change,
              posterUrl: card?.posterUrl ?? null,
            },
          }
        }

        switch (type) {
          case EUserActivityType.LIBRARY_ITEM_ADDED:
          case EUserActivityType.LIBRARY_STATUS_CHANGED:
            return {
              ...itemEvent(payload.item, { status: payload.status }),
              type: EProfileHistoryEvent.ITEM_STATUS,
            }
          case EUserActivityType.LIBRARY_RATING_CHANGED:
            return {
              ...itemEvent(payload.item, { rating: payload.rating }),
              type: EProfileHistoryEvent.ITEM_RATING,
            }
          case EUserActivityType.LIBRARY_FAVORITE_CHANGED:
            return {
              ...itemEvent(payload.item, { isFavorite: payload.isFavorite }),
              type: EProfileHistoryEvent.ITEM_FAVORITE,
            }
          case EUserActivityType.COLLECTION_FOLLOW:
            return {
              ...collectionEvent(payload.collection, {
                isFollowed: payload.isFollowed,
              }),
              type: EProfileHistoryEvent.COLLECTION_FOLLOW,
            }
          case EUserActivityType.COLLECTION_RATING:
            return {
              ...collectionEvent(payload.collection, {
                rating: payload.rating,
              }),
              type: EProfileHistoryEvent.COLLECTION_RATING,
            }
          case EUserActivityType.COLLECTION_FAVORITE:
            return {
              ...collectionEvent(payload.collection, {
                isFavorite: payload.isFavorite,
              }),
              type: EProfileHistoryEvent.COLLECTION_FAVORITE,
            }
          case EUserActivityType.COLLECTION_CREATED:
          case EUserActivityType.COLLECTION_UPDATED:
            return {
              ...collectionEvent(payload.collection, {}),
              type:
                type === EUserActivityType.COLLECTION_CREATED
                  ? EProfileHistoryEvent.COLLECTION_CREATED
                  : EProfileHistoryEvent.COLLECTION_UPDATED,
            }
        }
      }),
      nextCursor:
        entries.length > limit && !isUndefined(last)
          ? this.cursorService.create({
              scope,
              position: [last.createdAt.getTime(), last._id.toHexString()],
            })
          : null,
    }
  }

  private mapCards(
    cards: readonly Pick<Collection, "_id" | "title" | "media">[],
    responseLanguage: ELanguage,
  ) {
    return new Map(
      cards.map(({ _id, title, media }) => {
        const [poster] = mapMediaSources(
          media.filter((entry) => entry.type === EMediaType.POSTER),
          this.storageService,
        )

        return [
          _id.toHexString(),
          {
            title: mapLanguageText(title, responseLanguage),
            posterUrl: poster?.src ?? null,
          },
        ]
      }),
    )
  }

  private readPosition(cursor: string | undefined, scope: readonly unknown[]) {
    if (isUndefined(cursor)) {
      return undefined
    }

    const [createdAt, id] = this.cursorService.read({
      cursor,
      scope,
      invalidCursorMessage: DICTIONARY.user.library.invalidCursor,
      isPosition: (value): value is [number, string] =>
        isArray(value) &&
        value.length === 2 &&
        isInt(value[0]) &&
        isDate(new Date(value[0])) &&
        isString(value[1]) &&
        REGEX.MONGO_OBJECT_ID.test(value[1]),
    })

    return { createdAt: new Date(createdAt), id: new Types.ObjectId(id) }
  }
}

export { ProfileHistoryService }
