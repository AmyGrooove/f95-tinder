import { describe, expect, it } from "@jest/globals"
import { Types } from "mongoose"
import { EUserActivityType } from "@entities/userActivity/schemas/EUserActivityType"

import type { UserSession } from "@entities/userSession/schemas/userSession.schema"
import type { UserCollection } from "@entities/userCollection/schemas/userCollection.schema"
import { createAccount } from "@endpoints/account/__tests__/functions/createAccount"
import { getTestApplication } from "@app/__tests__/setup/setupIntegration"

import { createCollection } from "@endpoints/collection/__tests__/functions/createCollection"

describe("CollectionUserController", () => {
  it("блокирует изменение личной реакции с постороннего Origin", async () => {
    const { app } = getTestApplication()
    const { owner, collectionId } = await createCollection()
    const base = "/collections/" + collectionId
    const url = base + "/user"
    const response = await app.inject({
      method: "PATCH",
      url,
      headers: { ...owner.headers, origin: "https://foreign.example" },
      payload: { isFavorite: true },
    })
    expect(response.statusCode).toBe(403)
    const reaction = await app.inject({
      method: "GET",
      url: base,
      headers: owner.headers,
    })
    expect(reaction.statusCode).toBe(200)
    expect(reaction.json().viewer).toEqual({
      isFavorite: false,
      rating: null,
      isHidden: false,
      isFollowed: false,
      progress: 0,
    })
  })

  it("сохраняет параллельные первые реакции в одной записи без потери независимых полей", async () => {
    const { app, connection } = getTestApplication()
    const { collectionId } = await createCollection()
    const { user, headers } = await createAccount()
    const responses = await Promise.all(
      [
        { path: "favorite", payload: { isFavorite: true } },
        { path: "hidden", payload: { isHidden: true } },
        { path: "rating", payload: { rating: 8 } },
      ].map(async ({ payload }) =>
        app.inject({
          method: "PATCH",
          url: `/collections/${collectionId}/user`,
          headers,
          payload,
        }),
      ),
    )
    expect(responses.map((response) => response.statusCode)).toEqual([
      204, 204, 204,
    ])
    expect(responses.map((response) => response.body)).toEqual(["", "", ""])
    const records = await connection
      .collection("UserCollection")
      .find({ user: user._id, collectionId: new Types.ObjectId(collectionId) })
      .toArray()
    expect(records).toHaveLength(1)
    expect(records[0]).toMatchObject({
      isFavorite: true,
      isHidden: true,
      rating: 8,
    })
    const read = await app.inject({
      method: "GET",
      url: `/collections/${collectionId}`,
      headers,
    })
    expect(read.statusCode).toBe(200)
    expect(read.json().viewer).toEqual({
      isFavorite: true,
      isHidden: true,
      rating: 8,
      isFollowed: false,
      progress: 0,
    })
  })

  it("принимает несколько полей в одном запросе и отклоняет прежние маршруты", async () => {
    const { app } = getTestApplication()
    const { collectionId } = await createCollection()
    const { headers } = await createAccount()
    const base = "/collections/" + collectionId
    const response = await app.inject({
      method: "PATCH",
      url: base + "/user",
      headers,
      payload: {
        isFavorite: true,
        isHidden: true,
        rating: 8,
      },
    })
    expect(response.statusCode).toBe(204)
    expect(response.body).toBe("")
    expect(
      (await app.inject({ method: "GET", url: base, headers })).json().viewer,
    ).toEqual({
      isFavorite: true,
      isHidden: true,
      rating: 8,
      isFollowed: false,
      progress: 0,
    })
    for (const path of ["favorite", "hidden", "rating"]) {
      expect(
        (
          await app.inject({
            method: "PATCH",
            url: base + "/" + path,
            headers,
            payload: {},
          })
        ).statusCode,
      ).toBe(404)
    }
  })

  it("возвращает реакцию по умолчанию без создания записи", async () => {
    const { app, connection } = getTestApplication()
    const { collectionId, owner } = await createCollection()
    const response = await app.inject({
      method: "GET",
      url: `/collections/${collectionId}`,
      headers: owner.headers,
    })
    expect(response.statusCode).toBe(200)
    expect(response.headers["cache-control"]).toBe("no-store")
    expect(response.json().viewer).toEqual({
      isFavorite: false,
      rating: null,
      isHidden: false,
      isFollowed: false,
      progress: 0,
    })
    expect(await connection.collection("UserCollection").countDocuments()).toBe(
      0,
    )
  })

  it("сохраняет независимые реакции, снимает их и изолирует данные пользователей", async () => {
    const { app, connection } = getTestApplication()
    const { collectionId, owner } = await createCollection()
    const { user, headers } = await createAccount()
    const base = `/collections/${collectionId}`
    const changes = [
      {
        path: "favorite",
        payload: { isFavorite: true },
        expected: { isFavorite: true, rating: null, isHidden: false },
      },
      {
        path: "rating",
        payload: { rating: 10 },
        expected: { isFavorite: true, rating: 10, isHidden: false },
      },
      {
        path: "hidden",
        payload: { isHidden: true },
        expected: { isFavorite: true, rating: 10, isHidden: true },
      },
      {
        path: "rating",
        payload: { rating: 1 },
        expected: { isFavorite: true, rating: 1, isHidden: true },
      },
      {
        path: "rating",
        payload: { rating: null },
        expected: { isFavorite: true, rating: null, isHidden: true },
      },
      {
        path: "favorite",
        payload: { isFavorite: false },
        expected: { isFavorite: false, rating: null, isHidden: true },
      },
      {
        path: "hidden",
        payload: { isHidden: false },
        expected: { isFavorite: false, rating: null, isHidden: false },
      },
    ]
    for (const { payload, expected } of changes) {
      const response = await app.inject({
        method: "PATCH",
        url: `${base}/user`,
        headers,
        payload,
      })
      expect(response.statusCode).toBe(204)
      expect(response.headers["cache-control"]).toBe("no-store")
      expect(response.body).toBe("")
      expect(
        await connection.collection<UserCollection>("UserCollection").findOne({
          user: user._id,
          collectionId: new Types.ObjectId(collectionId),
        }),
      ).toMatchObject(expected)
      const read = await app.inject({
        method: "GET",
        url: `${base}`,
        headers,
      })
      expect(read.statusCode).toBe(200)
      expect(read.json().viewer).toEqual({
        ...expected,
        isFollowed: false,
        progress: 0,
      })
    }
    expect(await connection.collection("UserCollection").countDocuments()).toBe(
      1,
    )
    const ownerRead = await app.inject({
      method: "GET",
      url: `${base}`,
      headers: owner.headers,
    })
    expect(ownerRead.json().viewer).toEqual({
      isFavorite: false,
      rating: null,
      isHidden: false,
      isFollowed: false,
      progress: 0,
    })
    expect(await connection.collection("UserItem").countDocuments()).toBe(0)
    expect(await connection.collection("ItemCollection").countDocuments()).toBe(
      2,
    )
  })

  it("сбрасывает только личную реакцию и обновляет сводку и историю без потери прогресса", async () => {
    const { app, connection } = getTestApplication()
    const { collectionId, first } = await createCollection()
    const viewer = await createAccount()
    const other = await createAccount("anonymous", "198.18.1.2")
    const base = `/collections/${collectionId}`
    const url = base + "/user"
    const payload = {
      isFavorite: true,
      isFollowed: true,
      isHidden: true,
      rating: 8,
    }

    expect(
      (
        await app.inject({
          method: "PATCH",
          url: `/item/${first._id}/user`,
          headers: viewer.headers,
          payload: { status: "completed" },
        })
      ).statusCode,
    ).toBe(204)
    for (const [headers, rating] of [
      [viewer.headers, 8],
      [other.headers, 6],
    ] as const) {
      expect(
        (
          await app.inject({
            method: "PATCH",
            url,
            headers,
            payload: { ...payload, rating },
          })
        ).statusCode,
      ).toBe(204)
    }

    const before = (
      await app.inject({ method: "GET", url: base, headers: viewer.headers })
    ).json()
    expect(before.viewer).toEqual({ ...payload, progress: 1 })
    expect(before.summary).toEqual({
      itemCount: 2,
      ratingsCount: 2,
      ratingAverage: 7,
      favoritesCount: 2,
    })

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await app.inject({
        method: "DELETE",
        url,
        headers: viewer.headers,
      })
      expect(response.statusCode).toBe(204)
      expect(response.body).toBe("")
      expect(response.headers["cache-control"]).toBe("no-store")
    }

    const after = (
      await app.inject({ method: "GET", url: base, headers: viewer.headers })
    ).json()
    expect(after).toEqual({
      ...before,
      summary: {
        itemCount: 2,
        ratingsCount: 1,
        ratingAverage: 6,
        favoritesCount: 1,
      },
      viewer: {
        isFavorite: false,
        isFollowed: false,
        isHidden: false,
        rating: null,
        progress: 1,
      },
    })
    const otherRead = await app.inject({
      method: "GET",
      url: base,
      headers: other.headers,
    })
    expect(otherRead.json().viewer).toEqual({
      ...payload,
      rating: 6,
      progress: 0,
    })

    const collection = new Types.ObjectId(collectionId)
    expect(
      await connection
        .collection("UserCollection")
        .countDocuments({ collectionId: collection }),
    ).toBe(1)
    const events = await connection
      .collection("UserActivity")
      .find({
        user: viewer.user._id,
        "payload.collection": collection,
      })
      .toArray()
    expect(events.map(({ type, payload }) => ({ type, payload }))).toEqual(
      expect.arrayContaining([
        {
          type: EUserActivityType.COLLECTION_FOLLOW,
          payload: { collection, isFollowed: false },
        },
        {
          type: EUserActivityType.COLLECTION_RATING,
          payload: { collection, rating: null },
        },
        {
          type: EUserActivityType.COLLECTION_FAVORITE,
          payload: { collection, isFavorite: false },
        },
      ]),
    )
    expect(events).toHaveLength(6)
  })

  it("повторная установка реакции не создаёт дубль и не раскрывает внутренние поля", async () => {
    const { app, connection } = getTestApplication()
    const { collectionId, owner } = await createCollection()
    for (const isFavorite of [true, true]) {
      const response = await app.inject({
        method: "PATCH",
        url: `/collections/${collectionId}/user`,
        headers: owner.headers,
        payload: { isFavorite },
      })
      expect(response.statusCode).toBe(204)
      expect(response.body).toBe("")
      expect(
        await connection.collection("UserCollection").countDocuments(),
      ).toBe(1)
    }
  })

  it("запрещает автору оценивать свою подборку, разрешая сброс оценки и другие реакции", async () => {
    const { app, connection } = getTestApplication()
    const { collectionId, owner } = await createCollection()
    const url = `/collections/${collectionId}/user`
    expect(
      (
        await app.inject({
          method: "PATCH",
          url,
          headers: owner.headers,
          payload: { rating: 5 },
        })
      ).statusCode,
    ).toBe(409)
    expect(await connection.collection("UserCollection").countDocuments()).toBe(
      0,
    )
    const clear = await app.inject({
      method: "PATCH",
      url,
      headers: owner.headers,
      payload: { rating: null },
    })
    expect(clear.statusCode).toBe(204)
    expect(clear.body).toBe("")
  })

  it.each([
    { path: "favorite", payload: {} },
    { path: "favorite", payload: { isFavorite: "true" } },
    { path: "favorite", payload: { isFavorite: null } },
    { path: "favorite", payload: { isFavorite: true, unexpected: 4 } },
    { path: "hidden", payload: {} },
    { path: "hidden", payload: { isHidden: 1 } },
    { path: "hidden", payload: { isHidden: null } },
    { path: "rating", payload: {} },
    { path: "rating", payload: { rating: 0 } },
    { path: "rating", payload: { rating: 11 } },
    { path: "rating", payload: { rating: 1.5 } },
    { path: "rating", payload: { rating: "5" } },
  ])("отклоняет некорректное тело $path: $payload", async ({ payload }) => {
    const { app, connection } = getTestApplication()
    const { collectionId, owner } = await createCollection()
    const response = await app.inject({
      method: "PATCH",
      url: `/collections/${collectionId}/user`,
      headers: owner.headers,
      payload,
    })
    expect(response.statusCode).toBe(400)
    expect(await connection.collection("UserCollection").countDocuments()).toBe(
      0,
    )
  })

  it.each([
    { path: "сброс", method: "DELETE" as const, payload: undefined },
    {
      path: "favorite",
      method: "PATCH" as const,
      payload: { isFavorite: true },
    },
    { path: "rating", method: "PATCH" as const, payload: { rating: null } },
    { path: "hidden", method: "PATCH" as const, payload: { isHidden: true } },
  ])(
    "проверяет cookie, сессию, id и существование подборки для $path",
    async ({ method, payload }) => {
      const { app, connection } = getTestApplication()
      const { collectionId, owner } = await createCollection()
      const url = `/collections/${collectionId}/user`
      expect(
        (
          await app.inject({
            method,
            url,
            headers: { origin: "http://localhost" },
            payload,
          })
        ).statusCode,
      ).toBe(401)
      expect(
        (
          await app.inject({
            method,
            url,
            headers: {
              origin: "http://localhost",
              cookie: "__Host-accessToken=invalid",
            },
            payload,
          })
        ).statusCode,
      ).toBe(401)
      expect(
        (
          await app.inject({
            method,
            url: `/collections/invalid/user`,
            headers: owner.headers,
            payload,
          })
        ).statusCode,
      ).toBe(400)
      expect(
        (
          await app.inject({
            method,
            url: `/collections/${new Types.ObjectId().toHexString()}/user`,
            headers: owner.headers,
            payload,
          })
        ).statusCode,
      ).toBe(404)
      {
        expect(
          (
            await app.inject({
              method,
              url,
              headers: { ...owner.headers, origin: "https://evil.example" },
              payload,
            })
          ).statusCode,
        ).toBe(403)
      }
      await connection
        .collection("Collection")
        .updateOne(
          { _id: new Types.ObjectId(collectionId) },
          { $set: { deletedAt: new Date() } },
        )
      expect(
        (await app.inject({ method, url, headers: owner.headers, payload }))
          .statusCode,
      ).toBe(404)
      await connection
        .collection<UserSession>("UserSession")
        .updateOne(
          { _id: owner.session._id },
          { $set: { expiresAt: new Date(Date.now() - 1000) } },
        )
      expect(
        (await app.inject({ method, url, headers: owner.headers, payload }))
          .statusCode,
      ).toBe(401)
      expect(
        await connection.collection("UserCollection").countDocuments(),
      ).toBe(0)
    },
  )
})
