import { beforeEach, describe, expect, it, jest } from "@jest/globals"
import { ConflictException, NotFoundException } from "@nestjs/common"
import { model, mongo, Types } from "mongoose"
import type { ClientSession } from "mongoose"

import type { AuthService } from "@endpoints/auth/services/authService"
import { UserItemEventsService } from "@endpoints/userItem/services/userItemEventsService"
import { UserItemStatsService } from "@endpoints/userItem/services/userItemStatsService"
import type { ItemRepository } from "@entities/item/services/itemRepository"
import { EItemType } from "@entities/item/schemas/EItemType"
import type { ItemStatsRepository } from "@entities/itemStats/services/itemStatsRepository"
import type { SiteRatingsStatsRepository } from "@entities/siteStats/services/siteRatingsStatsRepository"
import type { TagItemRepository } from "@entities/tagItem/services/tagItemRepository"
import { EUnit } from "@entities/shared/schemas/EUnit"
import type { UserRepository } from "@entities/user/services/userRepository"
import { EUserItemStatus } from "@entities/userItem/schemas/EUserItemStatus"
import { UserItemSchema } from "@entities/userItem/schemas/userItem.schema"
import type { UserItem } from "@entities/userItem/schemas/userItem.schema"
import type { UserItemRepository } from "@entities/userItem/services/userItemRepository"
import type { MongoTransactionService } from "@infrastructure/database/services/mongoTransactionService"

import { UserItemService } from "../core/userItem.service"

describe("UserItemService", () => {
  const userId = new Types.ObjectId()
  const itemId = new Types.ObjectId()
  const UserItemModel = model<UserItem>(
    "MetricMutationUserItem",
    UserItemSchema.clone().set("timestamps", true),
  )
  const findOne = jest.fn<UserItemRepository["read"]["findOne"]>()
  const updateByFilter =
    jest.fn<UserItemRepository["write"]["updateByFilter"]>()
  const deleteByFilter =
    jest.fn<UserItemRepository["write"]["deleteByFilter"]>()
  const create = jest.fn<UserItemRepository["write"]["create"]>()
  const session = {} as ClientSession
  let isCommitted = false
  let entry = new UserItemModel()
  const run = jest.fn(
    async (callback: (session: ClientSession) => Promise<unknown>) => {
      const result = await callback(session)
      isCommitted = true
      return result
    },
  )
  const transactions = {
    run,
    assertManagedSession:
      jest.fn<MongoTransactionService["assertManagedSession"]>(),
  } as unknown as MongoTransactionService
  const events = new UserItemEventsService(transactions)
  const stats = new UserItemStatsService(
    {} as ItemStatsRepository,
    {} as SiteRatingsStatsRepository,
    events,
  )
  let updateMetrics: jest.SpiedFunction<UserItemStatsService["update"]>
  stats.onModuleInit()

  const service = new UserItemService(
    {
      verifyAccessToken: async () => ({ sub: String(userId) }),
      getSession: async () => ({}),
    } as unknown as AuthService,
    {
      read: { findById: async () => ({ _id: userId }) },
    } as unknown as UserRepository,
    {
      read: {
        checkIsExists: async () => true,
        findOne: async () => ({ _id: itemId, type: EItemType.MOVIE }),
      },
    } as unknown as ItemRepository,
    {
      read: { findOne },
      write: { create, updateByFilter, deleteByFilter },
    } as unknown as UserItemRepository,
    transactions,
    {} as TagItemRepository,
    events,
  )

  beforeEach(() => {
    jest.clearAllMocks()
    isCommitted = false
    entry = new UserItemModel({
      user: userId,
      item: itemId,
      status: EUserItemStatus.PLANNED,
      rating: 8,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    findOne.mockReset().mockImplementation(async () => entry)
    create.mockReset().mockImplementation(
      async (payload) =>
        new UserItemModel({
          ...payload,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
    )
    updateByFilter.mockReset().mockImplementation(async () => entry)
    deleteByFilter.mockReset().mockResolvedValue(entry)
    updateMetrics = jest.spyOn(stats, "update").mockResolvedValue(undefined)
  })

  it.each([10, null])(
    "обновляет оценку на %s и метрики до commit",
    async (rating) => {
      updateMetrics.mockImplementation(async (props) => {
        expect(isCommitted).toBe(false)
        expect(props).toMatchObject({
          itemId,
          previous: { rating: 8 },
          next: { rating },
          session,
        })
      })
      const response = await service.update("token", {
        itemId,
        body: { rating },
      })
      expect(response.rating).toBe(rating)
      expect(updateMetrics).toHaveBeenCalledTimes(1)
      expect(updateByFilter.mock.calls[0][2]).toEqual({ session })
    },
  )

  it.each([
    [{ rating: 8 }, EUserItemStatus.PLANNED, 8],
    [{ status: EUserItemStatus.SKIPPED }, EUserItemStatus.SKIPPED, null],
    [{ status: EUserItemStatus.BLOCKED }, EUserItemStatus.BLOCKED, null],
  ] as const)(
    "создаёт запись по PATCH %j и передаёт метрики в той же транзакции",
    async (body, status, rating) => {
      findOne.mockResolvedValueOnce(null)
      const created = await service.update("token", { itemId, body })
      expect(created).toMatchObject({
        status,
        rating,
        isFavorite: false,
        note: null,
      })
      expect(create.mock.calls[0][1]).toEqual({ session })
      expect(deleteByFilter.mock.calls[0][1]).toEqual({ session })
      expect(updateMetrics).toHaveBeenCalledWith(
        expect.objectContaining({
          itemId,
          previous: null,
          next: expect.objectContaining({ status, rating }),
          session,
        }),
      )
      expect(run).toHaveBeenCalledTimes(1)
    },
  )

  it.each([true, false])(
    "сохраняет новое избранное %s и передаёт независимые состояния",
    async (isFavorite) => {
      entry.isFavorite = !isFavorite
      await service.update("token", { itemId, body: { isFavorite } })
      expect(updateMetrics).toHaveBeenCalledWith(
        expect.objectContaining({
          previous: expect.objectContaining({ isFavorite: !isFavorite }),
          next: expect.objectContaining({ isFavorite }),
        }),
      )
    },
  )

  it.each([
    { note: "Заметка" },
    { rating: 8 },
    { isFavorite: false },
    { status: EUserItemStatus.BLOCKED },
  ])(
    "передаёт состояния для расчёта метрик при обновлении %j",
    async (body) => {
      await service.update("token", { itemId, body })
      expect(updateMetrics).toHaveBeenCalledTimes(1)
    },
  )

  it.each(["create", "update"] as const)(
    "передаёт все завершённые попытки при %s",
    async (operation) => {
      entry.status = EUserItemStatus.IN_PROGRESS
      entry.attempts = Array.from({ length: 4 }, () => ({
        id: new Types.ObjectId(),
        isCompleted: true,
        progress: null,
        unit: EUnit.MINUTE,
        startedAt: null,
        completedAt: null,
      }))
      if (operation === "create") {
        await service.createAttempt("token", {
          itemId,
          body: { isCompleted: true },
        })
      } else {
        await service.updateAttempt("token", {
          itemId,
          attemptId: entry.attempts[0].id,
          body: { isCompleted: false },
        })
      }
      expect(updateMetrics).toHaveBeenCalledWith(
        expect.objectContaining({
          previous: expect.objectContaining({ completedAttemptsCount: 4 }),
          next: expect.objectContaining({
            completedAttemptsCount: operation === "create" ? 5 : 3,
          }),
        }),
      )
    },
  )

  it("учитывает первую завершённую попытку через смену статуса", async () => {
    entry.rating = null
    await service.update("token", {
      itemId,
      body: { status: EUserItemStatus.COMPLETED },
    })
    expect(updateMetrics).toHaveBeenCalledWith(
      expect.objectContaining({
        next: expect.objectContaining({
          status: EUserItemStatus.COMPLETED,
          completedAttemptsCount: 1,
        }),
      }),
    )
  })

  it("удаляет запись и вычитает её вклад в той же session", async () => {
    await service.remove("token", itemId)
    expect(deleteByFilter).toHaveBeenCalledWith(
      { item: itemId, user: userId },
      { session },
    )
    expect(updateMetrics).toHaveBeenCalledWith(
      expect.objectContaining({
        itemId,
        previous: expect.objectContaining({ rating: 8 }),
        next: null,
        session,
      }),
    )
  })

  it("не обновляет метрики при удалении отсутствующей записи", async () => {
    deleteByFilter.mockResolvedValue(null)
    await expect(service.remove("token", itemId)).rejects.toBeInstanceOf(
      NotFoundException,
    )
    expect(updateMetrics).not.toHaveBeenCalled()
  })

  it("не записывает метрики при недопустимом переходе в skipped", async () => {
    await expect(
      service.update("token", {
        itemId,
        body: { status: EUserItemStatus.SKIPPED, rating: 10 },
      }),
    ).rejects.toBeInstanceOf(ConflictException)
    expect(updateByFilter).not.toHaveBeenCalled()
    expect(updateMetrics).not.toHaveBeenCalled()
    expect(isCommitted).toBe(false)
  })

  it.each(["userItem", "metrics", "commit"])(
    "передаёт ошибку %s",
    async (stage) => {
      const error = new Error("Транзакция не сохранена")
      if (stage === "userItem") {
        updateByFilter.mockRejectedValueOnce(error)
      } else if (stage === "metrics") {
        updateMetrics.mockRejectedValueOnce(error)
      } else {
        run.mockImplementationOnce(async (callback) => {
          await callback(session)
          throw error
        })
      }
      await expect(
        service.update("token", { itemId, body: { rating: 10 } }),
      ).rejects.toBe(error)
      expect(isCommitted).toBe(false)
    },
  )

  it.each([{ item: 1 }, { key: 1 }])(
    "повторяет транзакцию при конфликте первого создания метрики %j",
    async (keyPattern) => {
      run.mockRejectedValueOnce(
        new mongo.MongoServerError({ code: 11000, keyPattern }),
      )
      await service.update("token", { itemId, body: { rating: 9 } })
      expect(run).toHaveBeenCalledTimes(2)
    },
  )

  it("ограничивает повторы конфликта метрик тремя транзакциями", async () => {
    const error = new mongo.MongoServerError({
      code: 11000,
      keyPattern: { key: 1 },
    })
    run
      .mockRejectedValueOnce(error)
      .mockRejectedValueOnce(error)
      .mockRejectedValueOnce(error)
    await expect(
      service.update("token", { itemId, body: { rating: 9 } }),
    ).rejects.toBe(error)
    expect(run).toHaveBeenCalledTimes(3)
  })

  it("повторяет конфликт первого сохранения пары и обновляет победившую запись", async () => {
    findOne.mockResolvedValueOnce(null)
    create.mockRejectedValueOnce(
      new mongo.MongoServerError({
        code: 11000,
        keyPattern: { user: 1, item: 1 },
      }),
    )

    const result = await service.update("token", {
      itemId,
      body: { isFavorite: true },
    })

    expect(result).toMatchObject({ rating: 8, isFavorite: true })
    expect(run).toHaveBeenCalledTimes(2)
    expect(create).toHaveBeenCalledTimes(1)
    expect(updateMetrics).toHaveBeenCalledTimes(1)
  })
})
