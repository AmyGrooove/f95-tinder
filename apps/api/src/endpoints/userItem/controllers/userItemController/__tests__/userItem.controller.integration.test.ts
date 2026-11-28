import { describe, expect, it, jest } from "@jest/globals"
import { Types } from "mongoose"

import { UserItemEventsService } from "@endpoints/userItem/services/userItemEventsService"
import { readSavedUserItem } from "@endpoints/userItem/__tests__/functions/readSavedUserItem"
import { createAccount } from "@endpoints/account/__tests__/functions/createAccount"
import { ItemStatsRepository } from "@entities/itemStats/services/itemStatsRepository"
import { EItemType } from "@entities/item/schemas/EItemType"
import { ETagKey } from "@entities/tag/schemas/ETagKey"
import { ETagGroup } from "@entities/tag/schemas/ETagGroup"
import { TagItemRepository } from "@entities/tagItem/services/tagItemRepository"
import { DICTIONARY } from "@entities/shared/static/DICTIONARY"
import { ItemRepository } from "@entities/item/services/itemRepository"
import type { Item } from "@entities/item/schemas/item.schema"
import type { User } from "@entities/user/schemas/user.schema"
import type { UserSession } from "@entities/userSession/schemas/userSession.schema"
import { EUserItemStatus } from "@entities/userItem/schemas/EUserItemStatus"
import type { UserItem } from "@entities/userItem/schemas/userItem.schema"
import { UserItemRepository } from "@entities/userItem/services/userItemRepository"
import { getTestApplication } from "@app/__tests__/setup/setupIntegration"

describe("UserItemController", () => {
  it.each(["create", "skip", "block"] as const)(
    "обновляет метрики в транзакции создания %s",
    async (operation) => {
      const { app } = getTestApplication()
      const account = await createAccount()
      const item = await createItem()
      const applyItemStats = jest.spyOn(
        app.get(ItemStatsRepository),
        "applyChanges",
      )
      const response = await app.inject({
        method: "PATCH",
        url: `/item/${item._id}/user`,
        headers: account.headers,
        payload: {
          status:
            operation === "create"
              ? EUserItemStatus.PLANNED
              : operation === "skip"
                ? EUserItemStatus.SKIPPED
                : EUserItemStatus.BLOCKED,
        },
      })
      expect(response.statusCode).toBe(204)
      expect(response.body).toBe("")
      expect(await readSavedUserItem({ item: item._id })).toMatchObject({
        status:
          operation === "create"
            ? EUserItemStatus.PLANNED
            : operation === "skip"
              ? EUserItemStatus.SKIPPED
              : EUserItemStatus.BLOCKED,
      })
      expect(applyItemStats).toHaveBeenCalledTimes(
        operation === "create" ? 1 : 0,
      )
    },
  )

  it.each(["update", "createAttempt", "updateAttempt"] as const)(
    "сохраняет метрики вместе с операцией %s",
    async (operation) => {
      const { app } = getTestApplication()
      const owner = await createEntry(EUserItemStatus.IN_PROGRESS)
      const applyItemStats = jest.spyOn(
        app.get(ItemStatsRepository),
        "applyChanges",
      )
      const response = await app.inject({
        method: operation === "createAttempt" ? "POST" : "PATCH",
        url:
          operation === "update"
            ? `/item/${owner.entry.itemId}/user`
            : operation === "createAttempt"
              ? `/item/${owner.entry.itemId}/user/attempts`
              : `/item/${owner.entry.itemId}/user/attempts/${owner.entry.attempts[0]?.id}`,
        headers: owner.headers,
        payload: operation === "update" ? { rating: 9 } : { isCompleted: true },
      })
      expect(response.statusCode).toBe(204)
      const committed = await readEntry(owner.entry.id)
      if (operation === "update") {
        expect(committed.rating).toBe(9)
      } else if (operation === "createAttempt") {
        expect(committed.attempts).toHaveLength(2)
        expect(committed.attempts.at(-1)?.isCompleted).toBe(true)
      } else {
        expect(committed.attempts[0]?.isCompleted).toBe(true)
      }
      expect(applyItemStats).toHaveBeenCalledTimes(1)
    },
  )

  it.each([
    { field: "isFavorite", value: true },
    { field: "isFavorite", value: false },
    { field: "status", value: EUserItemStatus.ON_HOLD },
    { field: "status", value: EUserItemStatus.BLOCKED },
  ])(
    "пересчитывает метрики после изменения $field на $value",
    async ({ field, value }) => {
      const { app } = getTestApplication()
      const owner = await createEntry(EUserItemStatus.IN_PROGRESS)
      if (value === false) {
        const seeded = await app.inject({
          method: "PATCH",
          url: `/item/${owner.entry.itemId}/user`,
          headers: owner.headers,
          payload: { isFavorite: true },
        })
        expect(seeded.statusCode).toBe(204)
        expect(seeded.body).toBe("")
      }
      const applyItemStats = jest.spyOn(
        app.get(ItemStatsRepository),
        "applyChanges",
      )

      const response = await app.inject({
        method: "PATCH",
        url: `/item/${owner.entry.itemId}/user`,
        headers: owner.headers,
        payload: { [field]: value },
      })

      expect(response.statusCode).toBe(204)
      expect(response.body).toBe("")
      expect(applyItemStats).toHaveBeenCalledTimes(1)
    },
  )

  it.each(["create", "uncomplete"] as const)(
    "считает завершённые попытки без ограничения при операции %s",
    async (operation) => {
      const { app } = getTestApplication()
      const owner = await createEntry(EUserItemStatus.IN_PROGRESS)
      const first = await app.inject({
        method: "PATCH",
        url: `/item/${owner.entry.itemId}/user/attempts/${owner.entry.attempts[0]?.id}`,
        headers: owner.headers,
        payload: { isCompleted: true },
      })
      expect(first.statusCode).toBe(204)
      expect(first.body).toBe("")
      for (
        let index = 1;
        index < (operation === "create" ? 3 : 4);
        index += 1
      ) {
        const seeded = await app.inject({
          method: "POST",
          url: `/item/${owner.entry.itemId}/user/attempts`,
          headers: owner.headers,
          payload: { isCompleted: true },
        })
        expect(seeded.statusCode).toBe(204)
        expect(seeded.body).toBe("")
      }
      const record = await readEntry(owner.entry.id)
      const applyItemStats = jest.spyOn(
        app.get(ItemStatsRepository),
        "applyChanges",
      )
      const response = await app.inject({
        method: operation === "create" ? "POST" : "PATCH",
        url:
          operation === "create"
            ? `/item/${owner.entry.itemId}/user/attempts`
            : `/item/${owner.entry.itemId}/user/attempts/${record?.attempts[0]?.id}`,
        headers: owner.headers,
        payload: { isCompleted: operation === "create" },
      })

      expect(response.statusCode).toBe(204)
      expect(applyItemStats).toHaveBeenCalledTimes(1)
    },
  )

  it.each([
    { rating: null },
    { isFavorite: false },
    { status: EUserItemStatus.IN_PROGRESS },
    { isCompleted: false },
  ])(
    "не ставит пересчёт при повторной записи неизменившихся значений %j",
    async (payload) => {
      const { app } = getTestApplication()
      const owner = await createEntry(EUserItemStatus.IN_PROGRESS)
      const applyItemStats = jest.spyOn(
        app.get(ItemStatsRepository),
        "applyChanges",
      )
      const response = await app.inject({
        method: "PATCH",
        url:
          "isCompleted" in payload
            ? `/item/${owner.entry.itemId}/user/attempts/${owner.entry.attempts[0]?.id}`
            : `/item/${owner.entry.itemId}/user`,
        headers: owner.headers,
        payload,
      })

      expect(response.statusCode).toBe(204)
      expect(response.body).toBe("")
      expect(applyItemStats).not.toHaveBeenCalled()
    },
  )

  it.each(["note", "progress", "dates", "unfinishedAttempt"] as const)(
    "не запускает фоновые пересчёты при изменении только %s",
    async (operation) => {
      const { app } = getTestApplication()
      const owner = await createEntry(EUserItemStatus.IN_PROGRESS)
      const applyItemStats = jest.spyOn(
        app.get(ItemStatsRepository),
        "applyChanges",
      )
      const isAttempt = operation !== "note"
      const response = await app.inject({
        method: operation === "unfinishedAttempt" ? "POST" : "PATCH",
        url: !isAttempt
          ? `/item/${owner.entry.itemId}/user`
          : operation === "unfinishedAttempt"
            ? `/item/${owner.entry.itemId}/user/attempts`
            : `/item/${owner.entry.itemId}/user/attempts/${owner.entry.attempts[0]?.id}`,
        headers: owner.headers,
        payload:
          operation === "note"
            ? { note: "Заметка" }
            : operation === "dates"
              ? {
                  startedAt: "2026-10-01T00:00:00Z",
                  completedAt: "2026-10-02T00:00:00Z",
                }
              : { progress: 42 },
      })

      expect(response.statusCode).toBe(204)
      expect(applyItemStats).not.toHaveBeenCalled()
      const saved = await readEntry(owner.entry.id)
      if (operation === "note") {
        expect(saved.note).toBe("Заметка")
      } else if (operation === "dates") {
        expect(saved.attempts[0].completedAt).toEqual(
          new Date("2026-10-02T00:00:00Z"),
        )
        expect(saved.attempts[0].isCompleted).toBe(false)
      } else {
        expect(saved.attempts.at(-1)?.progress).toBe(42)
      }
    },
  )

  it.each([null, 8])(
    "вычитает метрики при удалении записи с оценкой %s",
    async (rating) => {
      const { app } = getTestApplication()
      const owner = await createEntry()
      const seeded = await app.inject({
        method: "PATCH",
        url: `/item/${owner.entry.itemId}/user`,
        headers: owner.headers,
        payload: { rating },
      })
      expect(seeded.statusCode).toBe(204)
      expect(seeded.body).toBe("")
      const applyItemStats = jest.spyOn(
        app.get(ItemStatsRepository),
        "applyChanges",
      )
      const response = await app.inject({
        method: "DELETE",
        url: `/item/${owner.entry.itemId}/user`,
        headers: owner.headers,
      })
      expect(response.statusCode).toBe(204)
      expect(applyItemStats).toHaveBeenCalledTimes(1)
    },
  )

  it("не ставит пересчёт при отказе создания, удаления и откате изменения", async () => {
    const { app } = getTestApplication()
    const owner = await createEntry(EUserItemStatus.PLANNED)
    const applyItemStats = jest.spyOn(
      app.get(ItemStatsRepository),
      "applyChanges",
    )
    const repeated = await app.inject({
      method: "PATCH",
      url: `/item/${owner.item._id}/user`,
      headers: owner.headers,
      payload: { status: EUserItemStatus.PLANNED },
    })
    expect(repeated.statusCode).toBe(204)
    const update = await app.inject({
      method: "PATCH",
      url: `/item/${owner.entry.itemId}/user`,
      headers: owner.headers,
      payload: { status: EUserItemStatus.SKIPPED, rating: 10 },
    })
    expect(update.statusCode).toBe(409)
    const remove = await app.inject({
      method: "DELETE",
      url: `/item/${new Types.ObjectId()}/user`,
      headers: owner.headers,
    })
    expect(remove.statusCode).toBe(404)
    const attempt = await app.inject({
      method: "POST",
      url: `/item/${owner.entry.itemId}/user/attempts`,
      headers: owner.headers,
      payload: { progress: 1 },
    })
    expect(attempt.statusCode).toBe(409)
    expect(applyItemStats).not.toHaveBeenCalled()
    expect(await readEntry(owner.entry.id)).toMatchObject({
      status: EUserItemStatus.PLANNED,
      rating: null,
      attempts: [],
    })
  })

  const synchronizeMutationReads = (count: number) => {
    const repository = getTestApplication().app.get(UserItemRepository).read
    const findOne = repository.findOne.bind(repository)
    let reads = 0
    let release = () => {}
    const ready = new Promise<void>((resolve) => {
      release = resolve
    })

    jest.spyOn(repository, "findOne").mockImplementation(async (...args) => {
      const record = await findOne(...args)
      reads += 1

      if (reads <= count) {
        if (reads === count) {
          release()
        }

        await ready
      }

      return record
    })
  }

  const createItem = async (type: EItemType = EItemType.MOVIE) => {
    return getTestApplication()
      .app.get(ItemRepository)
      .write.create({
        type,
        title: { ru: "Тестовый фильм", en: null },
      })
  }

  const createEntry = async (
    status: EUserItemStatus = EUserItemStatus.PLANNED,
    type: EItemType = EItemType.MOVIE,
  ) => {
    const account = await createAccount()
    const item = await createItem(type)
    const response = await getTestApplication().app.inject({
      method: "PATCH",
      url: `/item/${item._id}/user`,
      headers: account.headers,
      payload: { status },
    })
    expect(response.statusCode).toBe(204)
    expect(response.body).toBe("")

    return {
      ...account,
      item,
      entry: await readSavedUserItem({ item: item._id }),
    }
  }

  const readEntry = async (id: string) => {
    const record = await getTestApplication()
      .connection.collection<UserItem>("UserItem")
      .findOne({ _id: new Types.ObjectId(id) })

    if (record === null) {
      throw new Error("Тестовая запись библиотеки не найдена")
    }

    return record
  }

  const createCompletionTag = async (props: {
    item: Types.ObjectId
    key: string
    group: ETagGroup
    isAssigned?: boolean
  }) => {
    const { app, connection } = getTestApplication()
    const tag = {
      _id: new Types.ObjectId(),
      key: props.key,
      group: props.group,
      name: { ru: props.key, en: null },
    }
    await connection.collection("Tag").insertOne(tag)

    if (props.isAssigned !== false) {
      await app.get(TagItemRepository).write.create({
        item: props.item,
        tag: tag._id,
        relevanceScore: 1,
      })
    }
  }

  it.each([
    EItemType.SERIES,
    EItemType.ANIMATED_SERIES,
    EItemType.ANIME_SERIES,
  ])(
    "сохраняет и редактирует число серий сезона %s без вывода завершения",
    async (type) => {
      const { app, connection } = getTestApplication()
      const { entry, item, headers } = await createEntry(
        EUserItemStatus.IN_PROGRESS,
        type,
      )
      await connection
        .collection("Item")
        .updateOne({ _id: item._id }, { $set: { deletedAt: new Date() } })
      const url = `/item/${entry.itemId}/user/attempts`
      const created = await app.inject({
        method: "POST",
        url,
        headers,
        payload: { unit: "episode", progress: 0 },
      })
      expect(created.statusCode).toBe(204)
      expect(created.body).toBe("")
      const attempt = (
        await readSavedUserItem({ _id: new Types.ObjectId(entry.id) })
      ).attempts.at(-1)
      expect(attempt).toMatchObject({
        unit: "episode",
        progress: 0,
        isCompleted: false,
      })
      const updated = await app.inject({
        method: "PATCH",
        url: `${url}/${attempt?.id}`,
        headers,
        payload: { progress: 120 },
      })
      expect(updated.statusCode).toBe(204)
      expect(updated.body).toBe("")
      expect(
        (await readSavedUserItem({ _id: new Types.ObjectId(entry.id) })).status,
      ).toBe("inProgress")
      expect((await readEntry(entry.id)).attempts.at(-1)).toMatchObject({
        unit: "episode",
        progress: 120,
        isCompleted: false,
      })
      const changed = await app.inject({
        method: "PATCH",
        url: `${url}/${entry.attempts[0]?.id}`,
        headers,
        payload: { unit: "episode", progress: 5 },
      })
      expect(changed.statusCode).toBe(204)
      expect(changed.body).toBe("")
      expect((await readEntry(entry.id)).attempts[0]).toMatchObject({
        unit: "episode",
        progress: 5,
      })
    },
  )

  it.each([
    EItemType.MOVIE,
    EItemType.ANIMATED_MOVIE,
    EItemType.ANIME_MOVIE,
    EItemType.GAME,
    "missing" as const,
  ])("отклоняет серии для %s без частичного сохранения", async (type) => {
    const { app, connection } = getTestApplication()
    const { entry, item, headers } = await createEntry(
      EUserItemStatus.IN_PROGRESS,
      type === "missing" ? EItemType.SERIES : type,
    )
    if (type === "missing") {
      await connection.collection("Item").deleteOne({ _id: item._id })
    }
    const before = await readEntry(entry.id)
    for (const method of ["POST", "PATCH"] as const) {
      const response = await app.inject({
        method,
        url:
          `/item/${entry.itemId}/user/attempts` +
          (method === "PATCH" ? `/${entry.attempts[0]?.id}` : ""),
        headers,
        payload: { unit: "episode", progress: 5 },
      })
      expect(response.statusCode).toBe(400)
      expect(response.json()).toMatchObject({
        error: { message: DICTIONARY.userItem.invalidEpisodeUnit },
      })
      expect(await readEntry(entry.id)).toEqual(before)
    }
  })

  it.each([
    {
      type: EItemType.GAME,
      key: ETagKey.HAS_DEFINED_END_FALSE,
      group: ETagGroup.HAS_DEFINED_END,
      message: DICTIONARY.userItem.gameHasNoDefinedEnd,
    },
    ...[
      EItemType.SERIES,
      EItemType.ANIMATED_SERIES,
      EItemType.ANIME_SERIES,
    ].flatMap((type) =>
      [ETagKey.RELEASE_STATUS_ANNOUNCED, ETagKey.RELEASE_STATUS_ONGOING].map(
        (key) => ({
          type,
          key,
          group: ETagGroup.RELEASE_STATUS,
          message: DICTIONARY.userItem.seasonReleaseNotFinished,
        }),
      ),
    ),
  ])(
    "запрещает явное завершение $type при теге $key и сохраняет запись",
    async ({ type, key, group, message }) => {
      const { app, connection } = getTestApplication()
      const { entry, item, headers } = await createEntry(
        EUserItemStatus.IN_PROGRESS,
        type,
      )
      await createCompletionTag({ item: item._id, key, group })
      const before = await readEntry(entry.id)
      for (const request of [
        {
          method: "PATCH",
          url: `/item/${entry.itemId}/user`,
          payload: { status: "completed", note: "Не сохранить" },
        },
        {
          method: "POST",
          url: `/item/${entry.itemId}/user/attempts`,
          payload: { isCompleted: true },
        },
        {
          method: "PATCH",
          url: `/item/${entry.itemId}/user/attempts/${entry.attempts[0]?.id}`,
          payload: { isCompleted: true, progress: 10 },
        },
      ] as const) {
        const response = await app.inject({ ...request, headers })
        expect(response.statusCode).toBe(409)
        expect(response.json()).toMatchObject({ error: { message } })
        expect(await readEntry(entry.id)).toEqual(before)
      }
      const database = connection.db
      if (database === undefined) {
        throw new Error("Тестовая MongoDB не подключена")
      }
      await database.command({
        collMod: "UserItem",
        index: { name: "userItemSkippedExpiry", expireAfterSeconds: 3600 },
      })
      try {
        await connection.collection("UserItem").updateOne(
          { _id: new Types.ObjectId(entry.id) },
          {
            $set: {
              status: "skipped",
              attempts: [],
              expiresAt: new Date(Date.now() - 1000),
            },
          },
        )
        const skipped = await readEntry(entry.id)
        const rejected = await app.inject({
          method: "PATCH",
          url: `/item/${item._id}/user`,
          headers,
          payload: { status: "completed" },
        })
        expect(rejected.statusCode).toBe(409)
        expect(rejected.json()).toMatchObject({ error: { message } })
        expect(await readEntry(entry.id)).toEqual(skipped)
      } finally {
        await database.command({
          collMod: "UserItem",
          index: { name: "userItemSkippedExpiry", expireAfterSeconds: 0 },
        })
      }
    },
  )

  it.each([
    { method: "POST", payload: { unit: "percent" } },
    { method: "POST", payload: { unit: "percent", progress: 0 } },
    { method: "PATCH", payload: { unit: "percent" } },
    { method: "PATCH", payload: { progress: 10 } },
  ] as const)(
    "запрещает $method процентный ввод $payload для игры без конца",
    async ({ method, payload }) => {
      const { app, connection } = getTestApplication()
      const { entry, item, headers } = await createEntry(
        EUserItemStatus.IN_PROGRESS,
        EItemType.GAME,
      )
      await createCompletionTag({
        item: item._id,
        key: ETagKey.HAS_DEFINED_END_FALSE,
        group: ETagGroup.HAS_DEFINED_END,
      })
      await connection
        .collection("UserItem")
        .updateOne(
          { _id: new Types.ObjectId(entry.id) },
          { $set: { "attempts.0.unit": "percent", "attempts.0.progress": 20 } },
        )
      const before = await readEntry(entry.id)
      const response = await app.inject({
        method,
        headers,
        payload,
        url:
          `/item/${entry.itemId}/user/attempts` +
          (method === "PATCH" ? `/${entry.attempts[0]?.id}` : ""),
      })
      expect(response.statusCode).toBe(409)
      expect(response.json()).toMatchObject({
        error: { message: DICTIONARY.userItem.gameHasNoDefinedEnd },
      })
      expect(await readEntry(entry.id)).toEqual(before)
    },
  )

  it.each([
    {
      type: EItemType.GAME,
      key: "hasDefinedEndTrue",
      group: ETagGroup.HAS_DEFINED_END,
    },
    {
      type: EItemType.GAME,
      key: ETagKey.HAS_DEFINED_END_FALSE,
      group: ETagGroup.KEYWORD,
    },
    {
      type: EItemType.GAME,
      key: ETagKey.HAS_DEFINED_END_FALSE,
      group: ETagGroup.HAS_DEFINED_END,
      isAssigned: false,
    },
    ...["releaseStatusReleased", "releaseStatusCancelled"].map((key) => ({
      type: EItemType.SERIES,
      key,
      group: ETagGroup.RELEASE_STATUS,
    })),
    {
      type: EItemType.SERIES,
      key: ETagKey.RELEASE_STATUS_ONGOING,
      group: ETagGroup.RELEASE_STATUS,
      isAssigned: false,
    },
    {
      type: EItemType.SERIES,
      key: ETagKey.RELEASE_STATUS_ONGOING,
      group: ETagGroup.KEYWORD,
    },
  ])(
    "разрешает ручное завершение $type при теге $group/$key, назначение=$isAssigned",
    async ({ type, ...tag }) => {
      const { app } = getTestApplication()
      const { headers } = await createAccount()
      const item = await createItem(type)
      await createCompletionTag({ ...tag, item: item._id })
      const created = await app.inject({
        method: "PATCH",
        url: `/item/${item._id}/user`,
        headers,
        payload: { status: "completed" },
      })
      expect(created.statusCode).toBe(204)
      expect(created.body).toBe("")
      const entry = await readSavedUserItem({ item: item._id })
      const updated = await app.inject({
        method: "PATCH",
        url: `/item/${entry.itemId}/user`,
        headers,
        payload: { status: "completed" },
      })
      expect(updated.statusCode).toBe(204)
      expect(updated.body).toBe("")
      const attempt = await app.inject({
        method: "POST",
        url: `/item/${entry.itemId}/user/attempts`,
        headers,
        payload: { isCompleted: true, unit: "percent", progress: 100 },
      })
      expect(attempt.statusCode).toBe(204)
      expect(attempt.body).toBe("")
      expect((await readEntry(entry.id)).attempts.at(-1)).toMatchObject({
        isCompleted: true,
        unit: "percent",
        progress: 100,
      })
    },
  )

  it.each([EItemType.GAME, EItemType.SERIES])(
    "разрешает завершение %s без назначенных тегов завершения",
    async (type) => {
      const { entry } = await createEntry(EUserItemStatus.COMPLETED, type)
      expect(entry.attempts[0]?.isCompleted).toBe(true)
    },
  )

  it.each([EItemType.GAME, EItemType.SERIES])(
    "сохраняет историческое завершение %s при разрешённых правках",
    async (type) => {
      const { app } = getTestApplication()
      const { entry, item, headers } = await createEntry(
        EUserItemStatus.COMPLETED,
        type,
      )
      const url = `/item/${entry.itemId}/user`
      const attemptUrl = `${url}/attempts/${entry.attempts[0]?.id}`
      const prepared = await app.inject({
        method: "PATCH",
        url: attemptUrl,
        headers,
        payload: { unit: "percent", progress: 100 },
      })
      expect(prepared.statusCode).toBe(204)
      expect(prepared.body).toBe("")
      await createCompletionTag({
        item: item._id,
        key:
          type === EItemType.GAME
            ? ETagKey.HAS_DEFINED_END_FALSE
            : ETagKey.RELEASE_STATUS_ONGOING,
        group:
          type === EItemType.GAME
            ? ETagGroup.HAS_DEFINED_END
            : ETagGroup.RELEASE_STATUS,
      })
      for (const payload of [
        { rating: 8, note: "История", isFavorite: true },
        { status: "onHold" },
      ]) {
        const response = await app.inject({
          method: "PATCH",
          url,
          headers,
          payload,
        })
        expect(response.statusCode).toBe(204)
        expect(response.body).toBe("")
        expect(
          (await readSavedUserItem({ _id: new Types.ObjectId(entry.id) }))
            .attempts[0],
        ).toMatchObject({
          isCompleted: true,
          unit: "percent",
          progress: 100,
        })
      }
      for (const payload of [
        { completedAt: "2026-10-01T00:00:00.000Z" },
        { progress: null },
        { isCompleted: false },
        { unit: "minute", progress: 120 },
      ]) {
        const response = await app.inject({
          method: "PATCH",
          url: attemptUrl,
          headers,
          payload,
        })
        expect(response.statusCode).toBe(204)
        expect(response.body).toBe("")
        expect(
          (await readSavedUserItem({ _id: new Types.ObjectId(entry.id) }))
            .attempts[0],
        ).toMatchObject(payload)
      }
      const allowed = await app.inject({
        method: "POST",
        url: `${url}/attempts`,
        headers,
        payload:
          type === EItemType.GAME
            ? { progress: 120 }
            : { unit: "percent", progress: 100 },
      })
      expect(allowed.statusCode).toBe(204)
      expect(allowed.body).toBe("")
      expect((await readEntry(entry.id)).attempts.at(-1)?.isCompleted).toBe(
        false,
      )
    },
  )

  it("сохраняет запланированное произведение с обязательным статусом и значениями по умолчанию", async () => {
    const { entry, item, user } = await createEntry()

    expect(entry).toEqual({
      id: expect.stringMatching(/^[a-f0-9]{24}$/),
      itemId: item._id.toHexString(),
      status: EUserItemStatus.PLANNED,
      expiresAt: null,
      rating: null,
      isFavorite: false,
      note: null,
      attempts: [],
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    })
    expect(await readEntry(entry.id)).toMatchObject({
      user: user._id,
      item: item._id,
      status: EUserItemStatus.PLANNED,
      expiresAt: null,
      rating: null,
      isFavorite: false,
      note: null,
      attempts: [],
    })
  })

  it.each([
    EUserItemStatus.IN_PROGRESS,
    EUserItemStatus.ON_HOLD,
    EUserItemStatus.COMPLETED,
    EUserItemStatus.DROPPED,
  ])("создаёт первую попытку при добавлении со статусом %s", async (status) => {
    const { entry } = await createEntry(status)

    expect(entry.status).toBe(status)
    expect(entry.attempts).toHaveLength(1)
    expect(entry.attempts[0]).toMatchObject({
      id: expect.stringMatching(/^[a-f0-9]{24}$/),
      isCompleted: status === EUserItemStatus.COMPLETED,
      startedAt: null,
      completedAt: null,
      progress: null,
      unit: "minute",
    })
    const record = await readEntry(entry.id)
    expect(record.attempts[0]?.id).toEqual(
      new Types.ObjectId(entry.attempts[0]?.id),
    )
    expect(record.attempts[0]?.isCompleted).toBe(
      status === EUserItemStatus.COMPLETED,
    )
    expect(record.attempts[0]).not.toHaveProperty("status")
  })

  it.each([false, true])(
    "возвращает 404 без создания записи для отсутствующего или удалённого Item: %s",
    async (isDeleted) => {
      const { app, connection } = getTestApplication()
      const { headers } = await createAccount()
      const itemId = isDeleted ? (await createItem())._id : new Types.ObjectId()

      if (isDeleted) {
        await connection
          .collection<Item>("Item")
          .updateOne({ _id: itemId }, { $set: { deletedAt: new Date() } })
      }

      const response = await app.inject({
        method: "PATCH",
        url: `/item/${itemId}/user`,
        headers,
        payload: { status: "planned" },
      })

      expect(response.statusCode).toBe(404)
      expect(await connection.collection("UserItem").countDocuments()).toBe(0)
    },
  )

  it("создаёт запись с оценкой без статуса и повторяет запрос без нового события или записи", async () => {
    const { app, connection } = getTestApplication()
    const { user, headers } = await createAccount()
    const item = await createItem()
    const filter = { item: item._id, user: user._id }
    const applyItemStats = jest.spyOn(
      app.get(ItemStatsRepository),
      "applyChanges",
    )
    const publishChanged = jest.spyOn(
      app.get(UserItemEventsService),
      "publishChanged",
    )
    const request = {
      method: "PATCH",
      url: `/item/${item._id}/user`,
      headers,
      payload: { rating: 8 },
    } as const

    expect((await app.inject(request)).statusCode).toBe(204)
    const first = await readSavedUserItem(filter)
    expect(first).toMatchObject({
      status: EUserItemStatus.PLANNED,
      rating: 8,
      isFavorite: false,
      note: null,
      attempts: [],
    })
    expect((await app.inject(request)).statusCode).toBe(204)
    expect(await readSavedUserItem(filter)).toEqual(first)
    expect(await connection.collection("UserItem").countDocuments(filter)).toBe(
      1,
    )
    expect(applyItemStats).toHaveBeenCalledTimes(1)
    expect(publishChanged).toHaveBeenCalledTimes(1)
  })

  it("сохраняет оба параллельных первых PATCH и создаёт только одну запись и попытку", async () => {
    const { app, connection } = getTestApplication()
    const { headers, user } = await createAccount()
    const item = await createItem()
    const url = `/item/${item._id}/user`
    synchronizeMutationReads(2)
    const responses = await Promise.all(
      [
        { rating: 8 },
        { status: EUserItemStatus.IN_PROGRESS, isFavorite: true },
      ].map((payload) =>
        app.inject({ method: "PATCH", url, headers, payload }),
      ),
    )

    expect(responses.map((response) => response.statusCode)).toEqual([204, 204])
    const filter = { item: item._id, user: user._id }
    expect(await connection.collection("UserItem").countDocuments(filter)).toBe(
      1,
    )
    expect(await readSavedUserItem(filter)).toMatchObject({
      rating: 8,
      isFavorite: true,
      status: EUserItemStatus.IN_PROGRESS,
      attempts: [{ isCompleted: false }],
    })
  })

  it("позволяет разным пользователям добавить одно произведение", async () => {
    const { app, connection } = getTestApplication()
    const first = await createEntry()
    const second = await createAccount()
    const response = await app.inject({
      method: "PATCH",
      url: `/item/${first.item._id}/user`,
      headers: second.headers,
      payload: { status: "planned" },
    })

    expect(response.statusCode).toBe(204)
    expect(response.body).toBe("")
    expect(
      (await readSavedUserItem({ item: first.item._id, user: second.user._id }))
        .id,
    ).not.toBe(first.entry.id)
    expect(
      await connection
        .collection<UserItem>("UserItem")
        .countDocuments({ item: first.item._id }),
    ).toBe(2)
  })

  it("общий PATCH сохраняет все переданные поля и возвращает нормализованную запись", async () => {
    const { app } = getTestApplication()
    const { entry, headers } = await createEntry()
    const response = await app.inject({
      method: "PATCH",
      url: `/item/${entry.itemId}/user`,
      headers,
      payload: {
        status: "completed",
        rating: 9,
        isFavorite: true,
        note: "  Пересмотреть  ",
      },
    })

    expect(response.statusCode).toBe(204)
    expect(response.body).toBe("")
    expect(response.headers["cache-control"]).toBe("no-store")
    expect(
      await readSavedUserItem({ _id: new Types.ObjectId(entry.id) }),
    ).toMatchObject({
      status: "completed",
      rating: 9,
      isFavorite: true,
      note: "Пересмотреть",
      attempts: [{ isCompleted: true }],
    })
    expect(await readEntry(entry.id)).toMatchObject({
      status: "completed",
      rating: 9,
      isFavorite: true,
      note: "Пересмотреть",
      attempts: [{ isCompleted: true }],
    })
  })

  it("частичный PATCH сохраняет пропущенные поля и историю", async () => {
    const { app } = getTestApplication()
    const { entry, headers } = await createEntry(EUserItemStatus.COMPLETED)
    const prepared = await app.inject({
      method: "PATCH",
      url: `/item/${entry.itemId}/user`,
      headers,
      payload: { rating: 8, isFavorite: true, note: "Заметка" },
    })
    expect(prepared.statusCode).toBe(204)
    expect(prepared.body).toBe("")
    const before = await readEntry(entry.id)
    expect(before).toMatchObject({
      rating: 8,
      isFavorite: true,
      note: "Заметка",
    })
    const response = await app.inject({
      method: "PATCH",
      url: `/item/${entry.itemId}/user`,
      headers,
      payload: { rating: 9 },
    })

    expect(response.statusCode).toBe(204)
    expect(response.body).toBe("")
    expect(await readEntry(entry.id)).toMatchObject({
      rating: 9,
      status: before.status,
      isFavorite: before.isFavorite,
      note: before.note,
      attempts: before.attempts,
    })
  })

  it.each([
    { path: "rating", payload: { rating: null }, expected: { rating: null } },
    {
      path: "favorite",
      payload: { isFavorite: false },
      expected: { isFavorite: false },
    },
    { path: "note", payload: { note: null }, expected: { note: null } },
    { path: "note", payload: { note: "   " }, expected: { note: null } },
  ])(
    "PATCH /item/:itemId/user очищает $path без изменения остальных данных",
    async ({ payload, expected }) => {
      const { app } = getTestApplication()
      const { entry, headers } = await createEntry()
      const prepared = await app.inject({
        method: "PATCH",
        url: `/item/${entry.itemId}/user`,
        headers,
        payload: { rating: 8, isFavorite: true, note: "Заметка" },
      })
      expect(prepared.statusCode).toBe(204)
      expect(prepared.body).toBe("")
      expect(await readEntry(entry.id)).toMatchObject({
        rating: 8,
        isFavorite: true,
        note: "Заметка",
      })
      const response = await app.inject({
        method: "PATCH",
        url: `/item/${entry.itemId}/user`,
        headers,
        payload,
      })

      expect(response.statusCode).toBe(204)
      expect(response.body).toBe("")
      expect(await readEntry(entry.id)).toMatchObject({
        status: "planned",
        rating: 8,
        isFavorite: true,
        note: "Заметка",
        attempts: [],
        ...expected,
      })
    },
  )

  it("повтор установки избранного не переключает значение обратно", async () => {
    const { app } = getTestApplication()
    const { entry, headers } = await createEntry()

    for (const isFavorite of [true, true]) {
      const response = await app.inject({
        method: "PATCH",
        url: `/item/${entry.itemId}/user`,
        headers,
        payload: { isFavorite },
      })
      expect(response.statusCode).toBe(204)
      expect(response.body).toBe("")
      expect(await readEntry(entry.id)).toMatchObject({ isFavorite: true })
    }

    expect(await readEntry(entry.id)).toMatchObject({ isFavorite: true })
  })

  it("создаёт первую попытку при смене статуса и отмечает её завершённой без выдуманных дат", async () => {
    const { app } = getTestApplication()
    const { entry, headers } = await createEntry()
    let attemptId: string | undefined
    for (const status of [
      "inProgress",
      "onHold",
      "inProgress",
      "completed",
      "completed",
    ]) {
      const response = await app.inject({
        method: "PATCH",
        url: `/item/${entry.itemId}/user`,
        headers,
        payload: { status },
      })
      expect(response.statusCode).toBe(204)
      expect(response.body).toBe("")
      const result = await readSavedUserItem({
        _id: new Types.ObjectId(entry.id),
      })
      expect(result.status).toBe(status)
      expect(result.attempts).toHaveLength(1)
      attemptId = attemptId ?? result.attempts[0]?.id
      expect(result.attempts[0]).toEqual({
        id: attemptId,
        isCompleted: status === "completed",
        progress: null,
        unit: "minute",
        startedAt: null,
        completedAt: null,
      })
      expect((await readEntry(entry.id)).attempts[0]).toMatchObject({
        id: new Types.ObjectId(attemptId),
        isCompleted: status === "completed",
        startedAt: null,
        completedAt: null,
      })
    }
  })

  it.each(["planned", "blocked"])(
    "переход в %s сохраняет личные данные и попытки, но запрещает новые",
    async (status) => {
      const { app } = getTestApplication()
      const { entry, headers } = await createEntry(EUserItemStatus.COMPLETED)
      const prepared = await app.inject({
        method: "PATCH",
        url: `/item/${entry.itemId}/user`,
        headers,
        payload: { rating: 10, isFavorite: true, note: "Сохранить" },
      })
      expect(prepared.statusCode).toBe(204)
      expect(prepared.body).toBe("")
      const before = await readEntry(entry.id)
      const changed = await app.inject({
        method: "PATCH",
        url: `/item/${entry.itemId}/user`,
        headers,
        payload: { status },
      })
      expect(changed.statusCode).toBe(204)
      expect(changed.body).toBe("")
      expect(await readEntry(entry.id)).toMatchObject({
        status,
        expiresAt: null,
        rating: 10,
        isFavorite: true,
        note: "Сохранить",
        attempts: before.attempts,
      })
      const beforeAttempt = await readEntry(entry.id)
      const rejected = await app.inject({
        method: "POST",
        url: `/item/${entry.itemId}/user` + "/attempts",
        headers,
        payload: {},
      })
      expect(rejected.statusCode).toBe(409)
      expect(await readEntry(entry.id)).toEqual(beforeAttempt)
      const edited = await app.inject({
        method: "PATCH",
        url:
          `/item/${entry.itemId}/user` + "/attempts/" + entry.attempts[0]?.id,
        headers,
        payload: { progress: 80 },
      })
      expect(edited.statusCode).toBe(204)
      expect(edited.body).toBe("")
      expect(await readEntry(entry.id)).toMatchObject({
        status,
        attempts: [{ isCompleted: true, progress: 80 }],
      })
    },
  )

  it("смена статуса не создаёт повторную попытку автоматически, а POST добавляет её без потери истории", async () => {
    const { app } = getTestApplication()
    const { entry, headers } = await createEntry(EUserItemStatus.COMPLETED)
    const before = await readEntry(entry.id)
    const changed = await app.inject({
      method: "PATCH",
      url: `/item/${entry.itemId}/user`,
      headers,
      payload: { status: "inProgress" },
    })
    expect(changed.statusCode).toBe(204)
    expect(changed.body).toBe("")
    expect((await readEntry(entry.id)).attempts).toEqual(before.attempts)
    const added = await app.inject({
      method: "POST",
      url: `/item/${entry.itemId}/user` + "/attempts",
      headers,
      payload: {},
    })
    expect(added.statusCode).toBe(204)
    expect(added.body).toBe("")
    const result = await readSavedUserItem({
      _id: new Types.ObjectId(entry.id),
    })
    expect(result.status).toBe("inProgress")
    expect(result.attempts).toHaveLength(2)
    expect(result.attempts[0]).toEqual(entry.attempts[0])
    expect(result.attempts[1]).toMatchObject({
      isCompleted: false,
      progress: null,
      startedAt: null,
      completedAt: null,
    })
    const completed = await app.inject({
      method: "PATCH",
      url: `/item/${entry.itemId}/user`,
      headers,
      payload: { status: "completed" },
    })
    expect(completed.statusCode).toBe(204)
    expect(completed.body).toBe("")
    expect(
      (
        await readSavedUserItem({ _id: new Types.ObjectId(entry.id) })
      ).attempts.map((attempt) => attempt.isCompleted),
    ).toEqual([true, true])
  })

  it("конфликт skipped откатывает весь PATCH, включая оценку и заметку", async () => {
    const { app } = getTestApplication()
    const { entry, headers } = await createEntry(EUserItemStatus.IN_PROGRESS)
    const before = await readEntry(entry.id)
    const response = await app.inject({
      method: "PATCH",
      url: `/item/${entry.itemId}/user`,
      headers,
      payload: { status: "skipped", rating: 10, note: "Изменение" },
    })
    expect(response.statusCode).toBe(409)
    expect(await readEntry(entry.id)).toEqual(before)
  })

  it.each([
    {},
    { rating: 11, note: "Изменение" },
    { status: null, isFavorite: true },
    { isFavorite: null },
    { itemId: new Types.ObjectId().toHexString() },
    { attempts: [] },
  ])("отклоняет общий PATCH без изменения MongoDB: %j", async (payload) => {
    const { app } = getTestApplication()
    const { entry, headers } = await createEntry()
    const before = await readEntry(entry.id)
    const response = await app.inject({
      method: "PATCH",
      url: `/item/${entry.itemId}/user`,
      headers,
      payload,
    })

    expect(response.statusCode).toBe(400)
    expect(await readEntry(entry.id)).toEqual(before)
  })

  it("добавляет прошлую попытку с датами, сохраняя общий статус и прежнюю историю", async () => {
    const { app } = getTestApplication()
    const { entry, headers } = await createEntry(EUserItemStatus.IN_PROGRESS)
    const before = await readEntry(entry.id)
    const response = await app.inject({
      method: "POST",
      url: `/item/${entry.itemId}/user` + "/attempts",
      headers,
      payload: {
        isCompleted: true,
        progress: 90,
        startedAt: "2026-01-01T10:00:00.000Z",
        completedAt: "2026-01-01T11:30:00.000Z",
      },
    })
    expect(response.statusCode).toBe(204)
    expect(response.body).toBe("")
    const record = await readEntry(entry.id)
    expect(record.status).toBe("inProgress")
    expect(record.attempts).toHaveLength(2)
    expect(record.attempts[0]).toEqual(before.attempts[0])
    expect(record.attempts[1]).toMatchObject({
      id: expect.any(Types.ObjectId),
      isCompleted: true,
      progress: 90,
      unit: "minute",
      startedAt: new Date("2026-01-01T10:00:00.000Z"),
      completedAt: new Date("2026-01-01T11:30:00.000Z"),
    })
  })

  it("редактирует прогресс и полный просмотр по стабильному ID без смены общего статуса", async () => {
    const { app } = getTestApplication()
    const { entry, headers } = await createEntry(EUserItemStatus.IN_PROGRESS)
    const url =
      `/item/${entry.itemId}/user` + "/attempts/" + entry.attempts[0]?.id
    for (const payload of [
      { progress: 45 },
      { progress: 100, unit: "percent", isCompleted: true },
      {
        progress: null,
        isCompleted: false,
        startedAt: null,
        completedAt: null,
      },
    ]) {
      const response = await app.inject({
        method: "PATCH",
        url,
        headers,
        payload,
      })
      expect(response.statusCode).toBe(204)
      expect(response.body).toBe("")
      expect(
        (await readSavedUserItem({ _id: new Types.ObjectId(entry.id) })).status,
      ).toBe("inProgress")
      expect(
        (await readSavedUserItem({ _id: new Types.ObjectId(entry.id) }))
          .attempts[0],
      ).toMatchObject({
        id: entry.attempts[0]?.id,
        ...payload,
      })
      expect((await readEntry(entry.id)).attempts[0]).toMatchObject({
        id: new Types.ObjectId(entry.attempts[0]?.id),
        ...payload,
      })
    }
  })

  it.each([0, 100])(
    "сохраняет граничный прогресс %i процентов без автоматического полного просмотра",
    async (progress) => {
      const { app } = getTestApplication()
      const { entry, headers } = await createEntry(EUserItemStatus.ON_HOLD)
      const response = await app.inject({
        method: "POST",
        url: `/item/${entry.itemId}/user` + "/attempts",
        headers,
        payload: { unit: "percent", progress },
      })
      expect(response.statusCode).toBe(204)
      expect(response.body).toBe("")
      expect((await readEntry(entry.id)).attempts.at(-1)).toMatchObject({
        unit: "percent",
        progress,
        isCompleted: false,
        startedAt: null,
        completedAt: null,
      })
    },
  )

  it.each([
    { unit: "percent", progress: 101 },
    { unit: "percent", progress: -1 },
    { unit: "percent", progress: 0.5 },
    { progress: Number.MAX_SAFE_INTEGER + 1 },
    {
      startedAt: "2026-02-01T00:00:00.000Z",
      completedAt: "2026-01-01T00:00:00.000Z",
    },
    { isCompleted: null },
    { status: "completed" },
  ])(
    "отклоняет некорректное создание попытки без изменения записи: %j",
    async (payload) => {
      const { app } = getTestApplication()
      const { entry, headers } = await createEntry(EUserItemStatus.IN_PROGRESS)
      const before = await readEntry(entry.id)
      const response = await app.inject({
        method: "POST",
        url: `/item/${entry.itemId}/user` + "/attempts",
        headers,
        payload,
      })
      expect(response.statusCode).toBe(400)
      expect(await readEntry(entry.id)).toEqual(before)
    },
  )

  it.each([{}, { startedAt: "2026-02-01T00:00:00.000Z", progress: 30 }])(
    "отклоняет пустой или несогласованный PATCH попытки без частичного сохранения: %j",
    async (payload) => {
      const { app } = getTestApplication()
      const { entry, headers } = await createEntry(EUserItemStatus.COMPLETED)
      const url =
        `/item/${entry.itemId}/user` + "/attempts/" + entry.attempts[0]?.id
      const prepared = await app.inject({
        method: "PATCH",
        url,
        headers,
        payload: { completedAt: "2026-01-01T00:00:00.000Z" },
      })
      expect(prepared.statusCode).toBe(204)
      expect(prepared.body).toBe("")
      const before = await readEntry(entry.id)
      const response = await app.inject({
        method: "PATCH",
        url,
        headers,
        payload,
      })
      expect(response.statusCode).toBe(400)
      expect(await readEntry(entry.id)).toEqual(before)
    },
  )

  it("проверяет итоговые unit и progress при частичной смене единицы", async () => {
    const { app } = getTestApplication()
    const { entry, headers } = await createEntry(EUserItemStatus.IN_PROGRESS)
    const url =
      `/item/${entry.itemId}/user` + "/attempts/" + entry.attempts[0]?.id
    const prepared = await app.inject({
      method: "PATCH",
      url,
      headers,
      payload: { progress: 120 },
    })
    expect(prepared.statusCode).toBe(204)
    expect(prepared.body).toBe("")
    const before = await readEntry(entry.id)
    const rejected = await app.inject({
      method: "PATCH",
      url,
      headers,
      payload: { unit: "percent" },
    })
    expect(rejected.statusCode).toBe(400)
    expect(await readEntry(entry.id)).toEqual(before)
    const accepted = await app.inject({
      method: "PATCH",
      url,
      headers,
      payload: { unit: "percent", progress: 100 },
    })
    expect(accepted.statusCode).toBe(204)
    expect(accepted.body).toBe("")
    const invalidProgress = await app.inject({
      method: "PATCH",
      url,
      headers,
      payload: { progress: 101 },
    })
    expect(invalidProgress.statusCode).toBe(400)
    expect((await readEntry(entry.id)).attempts[0]).toMatchObject({
      unit: "percent",
      progress: 100,
    })
  })

  it("параллельные добавления попыток сохраняются без потери истории", async () => {
    const { app } = getTestApplication()
    const { entry, headers } = await createEntry(EUserItemStatus.IN_PROGRESS)
    const before = await readEntry(entry.id)
    synchronizeMutationReads(2)
    const responses = await Promise.all(
      [10, 20].map((progress) =>
        app.inject({
          method: "POST",
          url: `/item/${entry.itemId}/user` + "/attempts",
          headers,
          payload: { progress },
        }),
      ),
    )
    expect(responses.map((response) => response.statusCode)).toEqual([204, 204])
    const record = await readEntry(entry.id)
    expect(record.status).toBe("inProgress")
    expect(record.attempts).toHaveLength(3)
    expect(record.attempts[0]).toEqual(before.attempts[0])
    expect(record.attempts.slice(1)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ progress: 10 }),
        expect.objectContaining({ progress: 20 }),
      ]),
    )
  })

  it("параллельные исторические попытки и изменения полей не теряются", async () => {
    const { app } = getTestApplication()
    const { entry, headers } = await createEntry(EUserItemStatus.IN_PROGRESS)
    synchronizeMutationReads(4)
    const url = `/item/${entry.itemId}/user`
    const responses = await Promise.all([
      app.inject({
        method: "POST",
        url: url + "/attempts",
        headers,
        payload: { isCompleted: true, progress: 90 },
      }),
      app.inject({
        method: "POST",
        url: url + "/attempts",
        headers,
        payload: { isCompleted: false, progress: 30 },
      }),
      app.inject({ method: "PATCH", url, headers, payload: { rating: 8 } }),
      app.inject({
        method: "PATCH",
        url,
        headers,
        payload: { isFavorite: true },
      }),
    ])
    expect(responses.map((response) => response.statusCode).sort()).toEqual([
      204, 204, 204, 204,
    ])
    const record = await readEntry(entry.id)
    expect(record).toMatchObject({
      status: "inProgress",
      rating: 8,
      isFavorite: true,
    })
    expect(record.attempts).toHaveLength(3)
    expect(record.attempts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ isCompleted: true, progress: 90 }),
        expect.objectContaining({ isCompleted: false, progress: 30 }),
      ]),
    )
  })

  it.each([
    { method: "DELETE", path: "" },
    { method: "POST", path: "/attempts", payload: { isCompleted: true } },
    { method: "PATCH", path: "/attempts/current", payload: { progress: 10 } },
  ] as const)(
    "возвращает 404 без изменения чужой записи для $method $path",
    async ({ method, path, ...request }) => {
      const { app } = getTestApplication()
      const { entry } = await createEntry(EUserItemStatus.IN_PROGRESS)
      const other = await createAccount()
      const before = await readEntry(entry.id)
      const actualPath =
        path === "/attempts/current"
          ? `/attempts/${entry.attempts[0]?.id}`
          : path
      const response = await app.inject({
        method,
        url: `/item/${entry.itemId}/user${actualPath}`,
        headers: other.headers,
        ...request,
      })

      expect(response.statusCode).toBe(404)
      expect(await readEntry(entry.id)).toEqual(before)
    },
  )

  it("чужой идентификатор попытки не позволяет обновить её через собственную запись", async () => {
    const { app } = getTestApplication()
    const { item, entry } = await createEntry(EUserItemStatus.IN_PROGRESS)
    const other = await createAccount()
    const url = `/item/${item._id}/user`
    expect(
      (
        await app.inject({
          method: "PATCH",
          url,
          headers: other.headers,
          payload: { status: "inProgress" },
        })
      ).statusCode,
    ).toBe(204)
    const before = await readEntry(entry.id)
    const response = await app.inject({
      method: "PATCH",
      url: url + "/attempts/" + entry.attempts[0]?.id,
      headers: other.headers,
      payload: { progress: 10 },
    })
    expect(response.statusCode).toBe(404)
    expect(await readEntry(entry.id)).toEqual(before)
    const own = await readSavedUserItem({
      item: item._id,
      user: other.user._id,
    })
    expect(own.attempts).toMatchObject([{ progress: null }])
  })

  it.each(["none", "invalid", "expired", "revoked", "deletedUser"] as const)(
    "отклоняет изменение при недействительной авторизации: %s",
    async (kind) => {
      const { app, connection } = getTestApplication()
      const { entry, headers, session, user } = await createEntry()
      const before = await readEntry(entry.id)

      if (kind === "expired") {
        await connection
          .collection<UserSession>("UserSession")
          .updateOne(
            { _id: session._id },
            { $set: { expiresAt: new Date(Date.now() - 1000) } },
          )
      } else if (kind === "revoked") {
        await connection
          .collection<UserSession>("UserSession")
          .deleteOne({ _id: session._id })
      } else if (kind === "deletedUser") {
        await connection.collection<User>("User").deleteOne({ _id: user._id })
      }

      const requestHeaders =
        kind === "none"
          ? { origin: "http://localhost" }
          : kind === "invalid"
            ? { ...headers, cookie: "__Host-accessToken=invalid" }
            : headers
      const response = await app.inject({
        method: "PATCH",
        url: `/item/${entry.itemId}/user`,
        headers: requestHeaders,
        payload: { rating: 9 },
      })

      expect(response.statusCode).toBe(401)
      expect(await readEntry(entry.id)).toEqual(before)
    },
  )

  it("отклоняет посторонний Origin без изменения MongoDB", async () => {
    const { app } = getTestApplication()
    const { entry, headers } = await createEntry()
    const before = await readEntry(entry.id)
    const response = await app.inject({
      method: "PATCH",
      url: `/item/${entry.itemId}/user`,
      headers: { ...headers, origin: "https://untrusted.example" },
      payload: { rating: 9 },
    })

    expect(response.statusCode).toBe(403)
    expect(await readEntry(entry.id)).toEqual(before)
  })

  it("возвращает 404 для отсутствующей записи и попытки без создания новых данных", async () => {
    const { app } = getTestApplication()
    const { entry, headers } = await createEntry()
    const before = await readEntry(entry.id)
    const missing = new Types.ObjectId().toHexString()
    const missingEntry = await app.inject({
      method: "PATCH",
      url: `/item/${missing}/user`,
      headers,
      payload: { rating: 9 },
    })
    const missingAttempt = await app.inject({
      method: "PATCH",
      url: `/item/${entry.itemId}/user/attempts/${missing}`,
      headers,
      payload: { progress: 1 },
    })

    expect(missingEntry.statusCode).toBe(404)
    expect(missingAttempt.statusCode).toBe(404)
    expect(await readEntry(entry.id)).toEqual(before)
  })

  it("сохраняет доступ к существующей библиотеке после мягкого удаления Item", async () => {
    const { app, connection } = getTestApplication()
    const { entry, item, headers } = await createEntry()
    await connection
      .collection<Item>("Item")
      .updateOne({ _id: item._id }, { $set: { deletedAt: new Date() } })
    const response = await app.inject({
      method: "PATCH",
      url: `/item/${entry.itemId}/user`,
      headers,
      payload: { rating: 9 },
    })

    expect(response.statusCode).toBe(204)
    expect(response.body).toBe("")
    expect(await readEntry(entry.id)).toMatchObject({ rating: 9 })
  })

  it("удаляет всю запись с попытками, оставляя Item, пользователя и сессию", async () => {
    const { app, connection } = getTestApplication()
    const { entry, item, user, session, headers } = await createEntry(
      EUserItemStatus.COMPLETED,
    )
    const response = await app.inject({
      method: "DELETE",
      url: `/item/${entry.itemId}/user`,
      headers,
    })

    expect(response.statusCode).toBe(204)
    expect(response.body).toBe("")
    expect(response.headers["cache-control"]).toBe("no-store")
    expect(
      await connection
        .collection<UserItem>("UserItem")
        .findOne({ _id: new Types.ObjectId(entry.id) }),
    ).toBeNull()
    expect(
      await connection
        .collection<Item>("Item")
        .countDocuments({ _id: item._id }),
    ).toBe(1)
    expect(
      await connection
        .collection<User>("User")
        .countDocuments({ _id: user._id }),
    ).toBe(1)
    expect(
      await connection
        .collection<UserSession>("UserSession")
        .countDocuments({ _id: session._id }),
    ).toBe(1)
    const repeated = await app.inject({
      method: "DELETE",
      url: `/item/${entry.itemId}/user`,
      headers,
    })
    expect(repeated.statusCode).toBe(404)
  })
  it.each(["skip", "block"])(
    "создаёт %s с пустыми личными данными и корректным сроком",
    async (operation) => {
      const { app } = getTestApplication()
      const { headers } = await createAccount()
      const item = await createItem()
      const before = Date.now()
      const response = await app.inject({
        method: "PATCH",
        url: `/item/${item._id}/user`,
        headers,
        payload: {
          status:
            operation === "skip"
              ? EUserItemStatus.SKIPPED
              : EUserItemStatus.BLOCKED,
        },
      })
      const after = Date.now()
      expect(response.statusCode).toBe(204)
      expect(response.body).toBe("")
      expect(response.headers["cache-control"]).toBe("no-store")
      const entry = await readSavedUserItem({ item: item._id })
      expect(entry).toMatchObject({
        itemId: item._id.toHexString(),
        status: operation === "skip" ? "skipped" : "blocked",
        rating: null,
        isFavorite: false,
        note: null,
        attempts: [],
      })
      const record = await readEntry(entry.id)
      expect(record.status).toBe(entry.status)
      if (operation === "skip") {
        const duration = 90 * 24 * 60 * 60 * 1000
        const expiry = new Date(entry.expiresAt ?? "").getTime()
        expect(expiry).toBeGreaterThanOrEqual(before + duration)
        expect(expiry).toBeLessThanOrEqual(after + duration)
        expect(record.expiresAt).toEqual(new Date(expiry))
      } else {
        expect(entry.expiresAt).toBeNull()
        expect(record.expiresAt).toBeNull()
      }
      const removed = await app.inject({
        method: "DELETE",
        url: `/item/${entry.itemId}/user`,
        headers,
      })
      expect(removed.statusCode).toBe(204)
      expect(
        await getTestApplication()
          .connection.collection("UserItem")
          .countDocuments(),
      ).toBe(0)
    },
  )

  it.each(["skip", "block"])(
    "проверяет ограничения перехода существующей записи для %s",
    async (operation) => {
      const { app } = getTestApplication()
      const { entry, item, headers } = await createEntry(
        EUserItemStatus.COMPLETED,
      )
      const before = await readEntry(entry.id)
      const response = await app.inject({
        method: "PATCH",
        url: `/item/${item._id}/user`,
        headers,
        payload: {
          status:
            operation === "skip"
              ? EUserItemStatus.SKIPPED
              : EUserItemStatus.BLOCKED,
        },
      })
      if (operation === "skip") {
        expect(response.statusCode).toBe(409)
        expect(await readEntry(entry.id)).toEqual(before)
      } else {
        expect(response.statusCode).toBe(204)
        expect(await readEntry(entry.id)).toMatchObject({
          status: "blocked",
          attempts: before.attempts,
        })
      }
    },
  )

  it.each(["skip", "block"])(
    "повтор %s сохраняет исходную запись и срок",
    async (operation) => {
      const { app } = getTestApplication()
      const { headers } = await createAccount()
      const item = await createItem()
      const created = await app.inject({
        method: "PATCH",
        url: `/item/${item._id}/user`,
        headers,
        payload: {
          status:
            operation === "skip"
              ? EUserItemStatus.SKIPPED
              : EUserItemStatus.BLOCKED,
        },
      })
      expect(created.statusCode).toBe(204)
      expect(created.body).toBe("")
      const entry = await readSavedUserItem({ item: item._id })
      const before = await readEntry(entry.id)
      const repeated = await app.inject({
        method: "PATCH",
        url: `/item/${item._id}/user`,
        headers,
        payload: {
          status:
            operation === "skip"
              ? EUserItemStatus.SKIPPED
              : EUserItemStatus.BLOCKED,
        },
      })
      expect(repeated.statusCode).toBe(204)
      expect(await readEntry(entry.id)).toEqual(before)
    },
  )

  it("одновременные skip и block создают одну личную запись", async () => {
    const { app, connection } = getTestApplication()
    const { headers, user } = await createAccount()
    const item = await createItem()
    const responses = await Promise.all(
      ["skip", "block"].map((operation) =>
        app.inject({
          method: "PATCH",
          url: `/item/${item._id}/user`,
          headers,
          payload: {
            status:
              operation === "skip"
                ? EUserItemStatus.SKIPPED
                : EUserItemStatus.BLOCKED,
          },
        }),
      ),
    )
    expect(responses.map((response) => response.statusCode).sort()).toEqual([
      204, 204,
    ])
    expect(
      await connection
        .collection("UserItem")
        .countDocuments({ user: user._id, item: item._id }),
    ).toBe(1)
  })

  it.each([{ rating: 8 }, { isFavorite: true }, { note: "Заметка" }])(
    "не допускает skipped при наличии личных данных: %j",
    async (payload) => {
      const { app } = getTestApplication()
      const { entry, headers } = await createEntry()
      const url = `/item/${entry.itemId}/user`
      expect(
        (await app.inject({ method: "PATCH", url, headers, payload }))
          .statusCode,
      ).toBe(204)
      const before = await readEntry(entry.id)
      const response = await app.inject({
        method: "PATCH",
        url,
        headers,
        payload: { status: "skipped" },
      })
      expect(response.statusCode).toBe(409)
      expect(await readEntry(entry.id)).toEqual(before)
    },
  )

  it("очистка личных полей и переход в skipped выполняются атомарно", async () => {
    const { app } = getTestApplication()
    const { entry, headers } = await createEntry()
    const url = `/item/${entry.itemId}/user`
    expect(
      (
        await app.inject({
          method: "PATCH",
          url,
          headers,
          payload: { rating: 8, isFavorite: true, note: "Заметка" },
        })
      ).statusCode,
    ).toBe(204)
    const response = await app.inject({
      method: "PATCH",
      url,
      headers,
      payload: {
        status: "skipped",
        rating: null,
        isFavorite: false,
        note: null,
      },
    })
    expect(response.statusCode).toBe(204)
    expect(response.body).toBe("")
    expect(
      await readSavedUserItem({ _id: new Types.ObjectId(entry.id) }),
    ).toMatchObject({
      status: "skipped",
      rating: null,
      isFavorite: false,
      note: null,
      attempts: [],
      expiresAt: expect.any(String),
    })
    for (const payload of [
      { rating: 8 },
      { isFavorite: true },
      { note: "Заметка" },
    ]) {
      const before = await readEntry(entry.id)
      const rejected = await app.inject({
        method: "PATCH",
        url,
        headers,
        payload,
      })
      expect(rejected.statusCode).toBe(409)
      expect(await readEntry(entry.id)).toEqual(before)
    }
    const rejectedAttempt = await app.inject({
      method: "POST",
      url: url + "/attempts",
      headers,
      payload: {},
    })
    expect(rejectedAttempt.statusCode).toBe(409)
  })

  it("повтор skipped сохраняет срок, а выход из него очищает expiresAt", async () => {
    const { app } = getTestApplication()
    const { entry, headers } = await createEntry()
    const url = `/item/${entry.itemId}/user`
    const first = await app.inject({
      method: "PATCH",
      url,
      headers,
      payload: { status: "skipped" },
    })
    expect(first.statusCode).toBe(204)
    expect(first.body).toBe("")
    const deadline = (
      await readSavedUserItem({ _id: new Types.ObjectId(entry.id) })
    ).expiresAt
    const repeated = await app.inject({
      method: "PATCH",
      url,
      headers,
      payload: { status: "skipped" },
    })
    expect(repeated.statusCode).toBe(204)
    expect(repeated.body).toBe("")
    expect(
      (await readSavedUserItem({ _id: new Types.ObjectId(entry.id) }))
        .expiresAt,
    ).toBe(deadline)
    const blocked = await app.inject({
      method: "PATCH",
      url,
      headers,
      payload: { status: "blocked" },
    })
    expect(blocked.statusCode).toBe(204)
    expect(blocked.body).toBe("")
    expect((await readEntry(entry.id)).expiresAt).toBeNull()
    const library = await app.inject({
      method: "PATCH",
      url,
      headers,
      payload: { status: "inProgress" },
    })
    expect(library.statusCode).toBe(204)
    expect(library.body).toBe("")
    expect(
      await readSavedUserItem({ _id: new Types.ObjectId(entry.id) }),
    ).toMatchObject({
      expiresAt: null,
      status: "inProgress",
      attempts: [{ isCompleted: false }],
    })
  })

  it("PATCH по произведению заменяет просроченный skipped новой записью", async () => {
    const { app, connection } = getTestApplication()
    const { entry, item, headers } = await createEntry()
    await connection
      .collection("UserItem")
      .updateOne(
        { _id: new Types.ObjectId(entry.id) },
        { $set: { status: "skipped", expiresAt: new Date(Date.now() - 1000) } },
      )
    const fresh = await app.inject({
      method: "PATCH",
      url: `/item/${item._id}/user`,
      headers,
      payload: { status: "planned" },
    })
    expect(fresh.statusCode).toBe(204)
    expect(fresh.body).toBe("")
    expect((await readSavedUserItem({ item: item._id })).id).not.toBe(entry.id)
    expect(
      await connection
        .collection("UserItem")
        .countDocuments({ item: item._id }),
    ).toBe(1)
  })

  it.each(["skip", "block"])(
    "проверяет доступ и доступность Item для %s",
    async (operation) => {
      const { app, connection } = getTestApplication()
      const { headers } = await createAccount()
      const item = await createItem()
      const url = `/item/${item._id}/user`
      const payload = {
        status:
          operation === "skip"
            ? EUserItemStatus.SKIPPED
            : EUserItemStatus.BLOCKED,
      }
      const unauthenticated = await app.inject({
        method: "PATCH",
        url,
        headers: { origin: "http://localhost" },
        payload,
      })
      expect(unauthenticated.statusCode).toBe(401)
      const csrf = await app.inject({
        method: "PATCH",
        url,
        headers: { ...headers, origin: "https://untrusted.example" },
        payload,
      })
      expect(csrf.statusCode).toBe(403)
      await connection
        .collection("Item")
        .updateOne({ _id: item._id }, { $set: { deletedAt: new Date() } })
      for (const itemId of [
        item._id.toHexString(),
        new Types.ObjectId().toHexString(),
      ]) {
        const missing = await app.inject({
          method: "PATCH",
          url: `/item/${itemId}/user`,
          headers,
          payload,
        })
        expect(missing.statusCode).toBe(404)
      }
      expect(await connection.collection("UserItem").countDocuments()).toBe(0)
    },
  )

  it("TTL удаляет только просроченный skipped и сохраняет blocked и библиотечную запись", async () => {
    const { connection } = getTestApplication()
    const { entry, user } = await createEntry()
    const expired = new Date(Date.now() - 24 * 60 * 60 * 1000)
    const skipId = new Types.ObjectId()
    const blockId = new Types.ObjectId()
    const futureId = new Types.ObjectId()
    await connection.collection("UserItem").insertMany([
      {
        _id: skipId,
        user: user._id,
        item: new Types.ObjectId(),
        status: "skipped",
        expiresAt: expired,
        rating: null,
        isFavorite: false,
        note: null,
        attempts: [],
      },
      {
        _id: blockId,
        user: user._id,
        item: new Types.ObjectId(),
        status: "blocked",
        expiresAt: expired,
      },
      {
        _id: futureId,
        user: user._id,
        item: new Types.ObjectId(),
        status: "skipped",
        expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      },
    ])
    await connection
      .collection("UserItem")
      .updateOne(
        { _id: new Types.ObjectId(entry.id) },
        { $set: { expiresAt: expired } },
      )
    const indexes = await connection.collection("UserItem").indexes()
    expect(indexes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "userItemSkippedExpiry",
          key: { expiresAt: 1 },
          expireAfterSeconds: 0,
          partialFilterExpression: { status: "skipped" },
        }),
      ]),
    )
    const deadline = Date.now() + 120_000
    while (
      (await connection
        .collection("UserItem")
        .countDocuments({ _id: skipId })) > 0 &&
      Date.now() < deadline
    ) {
      await new Promise((resolve) => setTimeout(resolve, 500))
    }
    expect(
      await connection.collection("UserItem").findOne({ _id: skipId }),
    ).toBeNull()
    expect(
      await connection.collection("UserItem").countDocuments({
        _id: { $in: [blockId, futureId, new Types.ObjectId(entry.id)] },
      }),
    ).toBe(3)
  }, 150_000)
})
