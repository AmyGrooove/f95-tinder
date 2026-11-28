import { describe, expect, it } from "@jest/globals"
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger"
import { Types } from "mongoose"
import { createCollection } from "@endpoints/collection/__tests__/functions/createCollection"
import { getTestApplication } from "@app/__tests__/setup/setupIntegration"
import { ItemRepository } from "@entities/item/services/itemRepository"
import { EItemType } from "@entities/item/schemas/EItemType"
import type { ItemCollectionsResponseDto } from "@endpoints/collection/services/collectionContentService"

describe("CollectionReadController", () => {
  it("отклоняет QUERY состава без тела для существующей подборки", async () => {
    const { app } = getTestApplication()
    const { collectionId } = await createCollection()
    const response = await app.inject({
      method: "QUERY",
      url: "/collections/" + collectionId + "/items",
      headers: { origin: "http://localhost" },
    })
    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchObject({ error: { code: "BAD_REQUEST" } })
  })

  const query = (
    id: string,
    payload: object = {},
    headers?: Record<string, string>,
  ) => {
    const { app } = getTestApplication()
    return app.inject({
      method: "QUERY",
      url: "/collections/" + id + "/items",
      payload,
      headers,
    } as unknown as Parameters<typeof app.inject>[0])
  }

  it("возвращает метаданные и данные автора без состава и личной реакции", async () => {
    const { app } = getTestApplication()
    const { collectionId, owner, firstGroupId, textId, secondGroupId } =
      await createCollection()
    const response = await app.inject({
      method: "GET",
      url: "/collections/" + collectionId,
    })
    expect(response.statusCode).toBe(200)
    expect(response.headers["cache-control"]).toBe("no-store")
    expect(response.json()).toMatchObject({
      author: {
        userId: owner.user._id.toHexString(),
        username: owner.user.username,
        avatarUrl: null,
        displayName: owner.user.displayName,
      },
      blocks: [
        { blockId: firstGroupId },
        { blockId: textId },
        { blockId: secondGroupId },
      ],
    })
    expect(response.json()).not.toHaveProperty("authorId")
    expect(response.json()).not.toHaveProperty("items")
    expect(response.json()).not.toHaveProperty("viewer")
    const unauthorized = await app.inject({
      method: "GET",
      url: "/collections/" + collectionId,
      headers: { cookie: "__Host-accessToken=invalid" },
    })
    expect(unauthorized.statusCode).toBe(401)
  })

  it("возвращает автора null у подборки сайта", async () => {
    const { app, connection } = getTestApplication()
    const { collectionId } = await createCollection()
    await connection
      .collection("Collection")
      .updateOne(
        { _id: new Types.ObjectId(collectionId) },
        { $set: { author: null } },
      )
    const response = await app.inject({
      method: "GET",
      url: "/collections/" + collectionId,
    })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toHaveProperty("author", null)
  })

  it("возвращает состав без личных оценок и статусов гостю и владельцу без записей в библиотеке", async () => {
    const { collectionId, first, second, owner, firstGroupId, secondGroupId } =
      await createCollection()
    const response = await query(collectionId)
    expect(response.statusCode).toBe(200)
    expect(response.headers["accept-query"]).toBe("application/json")
    expect(response.headers["cache-control"]).toBe("no-store")
    expect(response.json()).toEqual({
      nextCursor: null,
      blocks: [
        {
          blockId: firstGroupId,
          type: "group",
          title: null,
          description: null,
          items: [
            {
              itemId: first._id.toHexString(),
              type: "movie",
              title: { ru: "Альфа", en: "Alpha" },
              posterUrl: null,
              note: "Заметка",
              ratingAverage: null,
              viewer: null,
            },
          ],
        },
        { type: "text", content: { ru: "Текст", en: null } },
        {
          blockId: secondGroupId,
          type: "group",
          title: { ru: "Группа", en: null },
          description: null,
          items: [
            {
              itemId: second._id.toHexString(),
              type: "movie",
              title: { ru: "Бета", en: "Beta" },
              posterUrl: null,
              note: null,
              ratingAverage: null,
              viewer: null,
            },
          ],
        },
      ],
    })
    const authenticated = await query(collectionId, {}, owner.headers)
    expect(authenticated.statusCode).toBe(200)
    expect(authenticated.json()).toEqual(response.json())
    const flat = await query(collectionId, {
      mode: "flat",
      sorting: { sort: "title" },
    })
    expect(flat.statusCode).toBe(200)
    expect(flat.json()).toMatchObject({
      blocks: [],
      items: [
        { itemId: first._id.toHexString() },
        { itemId: second._id.toHexString() },
      ],
    })
  })

  it("подгружает состав без пропусков, исключает удалённые Item и не повторяет текст", async () => {
    const { app, connection } = getTestApplication()
    const { collectionId, firstGroupId, first, second } =
      await createCollection()
    const extra = []
    for (let index = 0; index < 20; index += 1) {
      const item = await app.get(ItemRepository).write.create({
        type: EItemType.MOVIE,
        title: { ru: "Фильм " + index, en: null },
      })
      extra.push(item._id)
      await connection.collection("ItemCollection").insertOne({
        collectionId: new Types.ObjectId(collectionId),
        groupId: new Types.ObjectId(firstGroupId),
        item: item._id,
        position: index + 2,
        note: null,
      })
    }
    await connection
      .collection("Item")
      .updateOne({ _id: extra[2] }, { $set: { deletedAt: new Date() } })
    const firstResponse = await query(collectionId)
    expect(firstResponse.statusCode).toBe(200)
    const firstPage = firstResponse.json<ItemCollectionsResponseDto>()
    expect(firstPage.nextCursor).toEqual(expect.any(String))
    expect(
      firstPage.blocks.flatMap((block) =>
        block.type === "group" ? block.items.map(({ itemId }) => itemId) : [],
      ),
    ).toEqual(
      [first._id, ...extra.filter((_item, index) => index !== 2)].map(
        (itemId) => itemId.toHexString(),
      ),
    )
    const response = await query(collectionId, {
      cursor: firstPage.nextCursor,
    })
    expect(response.statusCode).toBe(200)
    const page = response.json<ItemCollectionsResponseDto>()
    expect(page.nextCursor).toBeNull()
    expect(page.blocks).toMatchObject([
      { type: "text", content: { ru: "Текст" } },
      { type: "group", items: [{ itemId: second._id.toHexString() }] },
    ])
    await connection
      .collection("Collection")
      .updateOne(
        { _id: new Types.ObjectId(collectionId) },
        { $inc: { version: 1 } },
      )
    expect(
      (await query(collectionId, { cursor: firstPage.nextCursor })).statusCode,
    ).toBe(400)
  })

  it("публикует в OpenAPI только новый контракт состава", () => {
    const { app } = getTestApplication()
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setOpenAPIVersion("3.2.0").build(),
    )
    expect(document.paths["/collections"]?.query).toBeUndefined()
    expect(
      document.paths["/collections/{collectionId}/filters"],
    ).toBeUndefined()
    expect(
      document.paths["/collections/{collectionId}/items"]?.query?.responses?.[
        "200"
      ],
    ).toMatchObject({
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/ItemCollectionsResponseDto" },
        },
      },
    })
    expect(
      document.components?.schemas?.ItemCollectionsResponseDto,
    ).toMatchObject({
      required: expect.arrayContaining(["nextCursor", "blocks"]),
      properties: {
        metadata: expect.any(Object),
        items: {
          type: "array",
          items: {
            $ref: "#/components/schemas/CollectionGroupItemResponseDto",
          },
        },
      },
    })
    expect(
      document.components?.schemas?.ItemCollectionsResponseDto,
    ).not.toMatchObject({ required: expect.arrayContaining(["items"]) })
    expect(
      document.components?.schemas?.ItemCollectionsResponseDto,
    ).not.toHaveProperty("properties.isHidden")
  })

  it("публикует collectionId как обязательный параметр пути для семи операций", () => {
    const { app } = getTestApplication()
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setOpenAPIVersion("3.2.0").build(),
    )
    const operations = [
      ["/collections/{collectionId}", "get"],
      ["/collections/{collectionId}", "patch"],
      ["/collections/{collectionId}", "delete"],
      ["/collections/{collectionId}/poster", "put"],
      ["/collections/{collectionId}/user", "delete"],
      ["/collections/{collectionId}/user", "patch"],
      ["/collections/{collectionId}/items", "query"],
    ] as const

    for (const [path, method] of operations) {
      const parameters = document.paths[path]?.[method]?.parameters ?? []
      const pathParameters = parameters.filter(
        (parameter) => "in" in parameter && parameter.in === "path",
      )
      expect(pathParameters).toEqual([
        expect.objectContaining({ name: "collectionId", required: true }),
      ])
    }
  })

  it("возвращает 404 для удалённых маршрутов и 400 для старых полей запроса", async () => {
    const { app } = getTestApplication()
    const { collectionId } = await createCollection()
    const oldQuery = {
      method: "QUERY",
      url: "/collections",
      payload: {},
    } as unknown as Parameters<typeof app.inject>[0]
    expect((await app.inject(oldQuery)).statusCode).toBe(404)
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/collections/" + collectionId + "/filters",
        })
      ).statusCode,
    ).toBe(404)
    for (const payload of [
      { page: 1 },
      { mode: "invalid" },
      { sort: "invalid" },
      { tags: [] },
      { cursor: "YWJj" },
    ]) {
      expect((await query(collectionId, payload)).statusCode).toBe(400)
    }
  })

  it("различает неверный ID, отсутствующую и удалённую подборку", async () => {
    const { app, connection } = getTestApplication()
    const { collectionId } = await createCollection()
    expect((await query("invalid")).statusCode).toBe(400)
    expect((await query(new Types.ObjectId().toHexString())).statusCode).toBe(
      404,
    )
    await connection
      .collection("Collection")
      .updateOne(
        { _id: new Types.ObjectId(collectionId) },
        { $set: { deletedAt: new Date() } },
      )
    expect((await query(collectionId)).statusCode).toBe(404)
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/collections/" + collectionId,
        })
      ).statusCode,
    ).toBe(404)
  })
})
