import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals"
import { ValidationPipe } from "@nestjs/common"
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from "@nestjs/platform-fastify"
import { Test } from "@nestjs/testing"
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger"

import { CacheService } from "@infrastructure/cache/services/cacheService"
import { CursorService } from "@infrastructure/cache/services/cursorService"
import { SearchService } from "@infrastructure/search/services/searchService"

import { TagSearchService } from "../../../services/tagSearchService"
import { TagController } from "../core/tag.controller"

describe("TagController", () => {
  let app: NestFastifyApplication
  const getCheckpoint = jest.fn<() => Promise<number | null>>()
  const search =
    jest.fn<
      (
        ...args: Parameters<SearchService["search"]>
      ) => ReturnType<SearchService["search"]>
    >()

  const documents = Array.from({ length: 60 }, (_value, index) => ({
    id: index.toString(16).padStart(24, "0"),
    key: "exampleTag",
    group: "ungrouped",
    name: { ru: "Пример", en: null },
  }))

  const query = async (payload: Record<string, unknown> | unknown[]) => {
    return app.inject({ method: "QUERY", url: "/tags", payload })
  }

  beforeEach(async () => {
    getCheckpoint.mockResolvedValue(1)
    search.mockImplementation(async (_index, query, options) => {
      const offset = options?.offset ?? 0
      const limit = options?.limit ?? documents.length

      return {
        hits: documents.slice(offset, offset + limit),
        estimatedTotalHits: documents.length,
        limit,
        offset,
        processingTimeMs: 0,
        query,
      }
    })

    const module = await Test.createTestingModule({
      controllers: [TagController],
      providers: [
        TagSearchService,
        CursorService,
        { provide: CacheService, useValue: { get: getCheckpoint } },
        { provide: SearchService, useValue: { search } },
      ],
    }).compile()

    app = module.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter(),
    )
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    )
    await app.init()
    await app.getHttpAdapter().getInstance().ready()
  })

  afterEach(async () => {
    await app.close()
  })

  it("публикует маршрут QUERY и DTO запроса и ответа в OpenAPI", () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setOpenAPIVersion("3.2.0").build(),
    )

    expect(document.paths["/tags"]?.query).toMatchObject({
      requestBody: {
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/TagsBodyDto" },
            examples: {
              filteredPage: {
                value: {
                  cursor: expect.any(String),
                },
              },
            },
          },
        },
      },
      responses: {
        "200": {
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/TagsResponseDto" },
            },
          },
        },
      },
    })
    const operation = document.paths["/tags"]?.query
    expect(operation).not.toHaveProperty([
      "requestBody",
      "content",
      "application/json",
      "examples",
      "filteredPage",
      "value",
      "limit",
    ])
    const schema = document.components?.schemas?.TagsBodyDto
    expect(schema).not.toHaveProperty("properties.limit")
    expect(schema).toMatchObject({
      properties: {
        groups: {
          type: "array",
          items: {
            properties: {
              allOf: { type: "array", items: { type: ["string", "null"] } },
            },
          },
        },
      },
    })
  })

  it("возвращает весь словарь страницами по 30 без повторов и лишнего курсора на точной границе", async () => {
    const ids: string[] = []
    let cursor: string | null = null

    for (let page = 0; page < 2; page += 1) {
      const response = await query(cursor === null ? {} : { cursor })
      expect(response.statusCode).toBe(200)
      const body = response.json<{
        items: { tagId: string }[]
        nextCursor: string | null
      }>()
      expect(body.items).toHaveLength(30)
      ids.push(...body.items.map(({ tagId }) => tagId))
      cursor = body.nextCursor
    }

    expect(ids).toEqual(documents.map(({ id }) => id))
    expect(cursor).toBeNull()
  })

  it("передаёт очищенный текст и фильтры в индекс и возвращает nullable поля", async () => {
    const response = await query({
      search: "  примре  ",
      groups: [{ allOf: [null], anyOf: ["genre", null], noneOf: ["style"] }],
    })

    expect(response.statusCode).toBe(200)
    expect(response.json().items[0]).toEqual({
      tagId: documents[0].id,
      key: documents[0].key,
      name: documents[0].name,
      group: null,
    })
    expect(search).toHaveBeenCalledWith("site_tags", "примре", {
      offset: 0,
      limit: 31,
      sort: ["id:asc"],
      filter: [
        'group = "ungrouped"',
        'group IN ["genre","ungrouped"]',
        'group NOT IN ["style"]',
      ],
    })
  })

  it("возвращает пустую выдачу для нескольких обязательных групп", async () => {
    const response = await query({ groups: [{ allOf: ["genre", null] }] })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ items: [], nextCursor: null })
    expect(search).not.toHaveBeenCalled()
  })

  it("привязывает курсор к запросу и допускает перестановку значений фильтра", async () => {
    const first = await query({
      search: "example",
      groups: [{ anyOf: ["genre", null] }],
    })
    const { nextCursor } = first.json<{ nextCursor: string }>()
    expect(typeof nextCursor).toBe("string")

    expect(
      (
        await query({
          search: "example",
          groups: [{ anyOf: [null, "genre"] }],
          cursor: nextCursor,
        })
      ).statusCode,
    ).toBe(200)

    for (const changes of [
      { search: "other" },
      { groups: [{ anyOf: [null] }] },
    ]) {
      expect(
        (
          await query({
            search: "example",
            groups: [{ anyOf: ["genre", null] }],
            cursor: nextCursor,
            ...changes,
          })
        ).statusCode,
      ).toBe(400)
    }
  })

  it.each([
    { search: " " },
    { limit: 10 },
    { limit: "50" },
    { limit: 100 },
    { groups: null },
    { groups: [{ anyOf: [] }] },
    { groups: [{ allOf: ["genre", "genre"] }] },
    { groups: [{ noneOf: ["unknown"] }] },
    { groups: [{ unknown: ["genre"] }] },
    { group: { anyOf: ["genre"] } },
    { q: "legacy" },
  ])("отклоняет некорректное тело %j", async (body) => {
    expect((await query(body)).statusCode).toBe(400)
    expect(getCheckpoint).not.toHaveBeenCalled()
    expect(search).not.toHaveBeenCalled()
  })

  it("отклоняет отсутствующее тело и массив до чтения контрольной отметки", async () => {
    const missing = await app.inject({ method: "QUERY", url: "/tags" })

    expect(missing.statusCode).toBe(400)
    expect((await query([])).statusCode).toBe(400)
    expect(getCheckpoint).not.toHaveBeenCalled()
  })

  it("возвращает 503 до первого успешного обновления и при ошибке индекса", async () => {
    getCheckpoint.mockResolvedValueOnce(null)
    expect((await query({})).statusCode).toBe(503)
    expect(search).not.toHaveBeenCalled()

    search.mockRejectedValueOnce(new Error("index unavailable"))
    expect((await query({})).statusCode).toBe(503)
  })
})
