import { describe, expect, it, jest } from "@jest/globals"
import { ConflictException, NotFoundException } from "@nestjs/common"
import { Types } from "mongoose"

import type { CollectionAuthService } from "@endpoints/collection/services/collectionAuthService"
import type { CollectionRepository } from "@entities/collection/services/collectionRepository"
import type { SiteCollectionRatingsStatsRepository } from "@entities/siteStats/services/siteCollectionRatingsStatsRepository"
import type { ClientSession } from "mongoose"
import { EUserActivityType } from "@entities/userActivity/schemas/EUserActivityType"
import type { UserActivityRepository } from "@entities/userActivity/services/userActivityRepository"
import type { MongoTransactionService } from "@infrastructure/database/services/mongoTransactionService"
import type { UserCollectionRepository } from "@entities/userCollection/services/userCollectionRepository"

import { CollectionUserService } from "../core/collectionUser.service"

describe("CollectionUserService", () => {
  const userId = new Types.ObjectId()
  const id = new Types.ObjectId()

  const setup = () => {
    const auth = { authenticate: jest.fn(async () => userId) }
    const collections = {
      findNotDeletedAuthorById: jest
        .fn<() => Promise<{ author: Types.ObjectId } | null>>()
        .mockResolvedValue({ author: new Types.ObjectId() }),
    }
    const reactions = {
      write: {
        deleteByFilter:
          jest.fn<UserCollectionRepository["write"]["deleteByFilter"]>(),
      },
      upsertReaction: jest.fn<UserCollectionRepository["upsertReaction"]>(),
    }
    const session = {} as ClientSession
    const transaction = {
      run: async (callback: (session: ClientSession) => Promise<void>) =>
        callback(session),
    }
    const activity = { append: jest.fn<UserActivityRepository["append"]>() }
    const siteRatings = {
      applyChanges:
        jest.fn<SiteCollectionRatingsStatsRepository["applyChanges"]>(),
    }
    const service = new CollectionUserService(
      auth as unknown as CollectionAuthService,
      collections as unknown as CollectionRepository,
      reactions as unknown as UserCollectionRepository,
      transaction as unknown as MongoTransactionService,
      activity as unknown as UserActivityRepository,
      siteRatings as unknown as SiteCollectionRatingsStatsRepository,
    )
    return { collections, reactions, activity, session, service }
  }

  it("возвращает 404 при сбросе реакции на недоступную подборку", async () => {
    const { collections, reactions, service } = setup()
    collections.findNotDeletedAuthorById.mockResolvedValueOnce(null)
    await expect(service.resetReaction("token", id)).rejects.toThrow(
      NotFoundException,
    )
    expect(reactions.write.deleteByFilter).not.toHaveBeenCalled()
  })

  it("сбрасывает реакцию пользователя и добавляет только изменившиеся значения в историю", async () => {
    const { reactions, activity, session, service } = setup()
    reactions.write.deleteByFilter.mockResolvedValueOnce({
      isFollowed: true,
      isFavorite: false,
      rating: 8,
      isHidden: true,
    } as NonNullable<
      Awaited<ReturnType<UserCollectionRepository["write"]["deleteByFilter"]>>
    >)
    reactions.write.deleteByFilter.mockResolvedValueOnce(null)

    await service.resetReaction("token", id)
    await service.resetReaction("token", id)
    expect(reactions.write.deleteByFilter).toHaveBeenCalledWith(
      { user: userId, collectionId: id },
      { session },
    )
    expect(reactions.upsertReaction).not.toHaveBeenCalled()
    expect(activity.append.mock.calls).toEqual([
      [
        userId,
        [
          {
            type: EUserActivityType.COLLECTION_FOLLOW,
            payload: { collection: id, isFollowed: false },
          },
          {
            type: EUserActivityType.COLLECTION_RATING,
            payload: { collection: id, rating: null },
          },
        ],
        session,
      ],
      [userId, [], session],
    ])
  })

  it("запрещает выставлять оценку своей подборке до сохранения реакции", async () => {
    const { collections, reactions, service } = setup()
    collections.findNotDeletedAuthorById.mockResolvedValueOnce({
      author: new Types.ObjectId(userId),
    })

    await expect(
      service.updateReaction("token", { id, reaction: { rating: 5 } }),
    ).rejects.toThrow(ConflictException)
    expect(reactions.upsertReaction).not.toHaveBeenCalled()
  })

  it("записывает первое добавление в избранное в одной транзакции с реакцией", async () => {
    const { reactions, activity, session, service } = setup()
    const reaction = { isFavorite: true }
    reactions.upsertReaction.mockResolvedValueOnce(null)

    await service.updateReaction("token", { id, reaction })
    expect(reactions.upsertReaction).toHaveBeenCalledWith(
      { userId, collectionId: id, reaction },
      { session, returnDocument: "before" },
    )
    expect(activity.append).toHaveBeenCalledWith(
      userId,
      [
        {
          type: EUserActivityType.COLLECTION_FAVORITE,
          payload: { collection: id, isFavorite: true },
        },
      ],
      session,
    )
  })
})
