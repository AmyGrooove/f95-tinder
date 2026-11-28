import { Controller, Cookies, Get, Header, Param } from "@nestjs/common"
import { ApiCookieAuth, ApiParam, ApiSecurity } from "@nestjs/swagger"
import { Types } from "mongoose"

import {
  ItemResponseDto,
  ItemService,
} from "@endpoints/item/services/itemService"
import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { MongoObjectIdHandler } from "@infrastructure/database/services/mongoObjectIdHandler"
import {
  ApiEndpoint,
  SWAGGER_RESPONSE_HEADERS,
} from "@infrastructure/logger/decorators/ApiEndpoint"
import { REGEX } from "@shared/static/REGEX"

const { common, item, tags } = SWAGGER_DICTIONARY

const ITEM_EXAMPLE_FIELDS = {
  media: {
    posterUrls: ["https://cdn.example.com/posters/orbit.webp"],
    screenshotUrls: ["https://cdn.example.com/screenshots/orbit.webp"],
    trailerUrls: ["https://cdn.example.com/trailers/orbit.mp4"],
  },
  description: { ru: "Истории о космосе", en: "Stories about space" },
  tags: [
    {
      tagId: "000000000000000000000007",
      key: "scienceFiction",
      group: "genre",
      name: { ru: "Научная фантастика", en: "Science fiction" },
    },
  ],
  relations: [
    {
      itemId: "000000000000000000000003",
      type: "movie",
      title: { ru: "Орбита 2", en: "Orbit 2" },
      posterUrl: null,
      role: {
        roleId: "000000000000000000000004",
        key: "sequel",
        name: { ru: "Продолжение", en: "Sequel" },
      },
    },
  ],
  summary: {
    ratingAverage: 8.1,
    ratingsCount: 24,
    favoritesCount: 6,
    statusCounts: {
      planned: 8,
      inProgress: 2,
      onHold: 1,
      completed: 28,
      dropped: 1,
    },
  },
  releaseDate: "2025-03-21T00:00:00Z",
  ageRestriction: "12",
}

const ITEM_MOVIE_EXAMPLE = {
  ...ITEM_EXAMPLE_FIELDS,
  type: "movie",
  title: { ru: "Орбита", en: "Orbit" },
  details: { movie: { duration: 104 }, series: null, game: null },
  aliases: ["Project Orbit"],
}

@Controller("item")
class ItemController {
  constructor(private readonly itemService: ItemService) {}

  @Get(":itemId")
  @Header("Cache-Control", "no-store")
  @ApiSecurity({})
  @ApiCookieAuth("accessCookie")
  @ApiParam({
    name: "itemId",
    type: String,
    description: item.id,
    schema: { type: "string", pattern: REGEX.MONGO_OBJECT_ID.source },
  })
  @ApiEndpoint({
    operationId: "ItemController_getById",
    tags: [tags.itemPage],
    summary: item.get,
    description: item.description,
    response: {
      status: 200,
      description: item.response,
      type: ItemResponseDto,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
      examples: {
        movie: {
          summary: "Пример ответа (гость, фильм)",
          value: ITEM_MOVIE_EXAMPLE,
        },
        withViewer: {
          summary: "Пример ответа (авторизованный пользователь, фильм)",
          value: {
            ...ITEM_MOVIE_EXAMPLE,
            viewer: {
              status: "completed",
              rating: 8,
              isFavorite: true,
              note: "Пересмотреть позже",
              userItemId: "000000000000000000000006",
              attempts: [
                {
                  isCompleted: true,
                  progress: 104,
                  unit: "minute",
                  startedAt: "2026-11-25T12:00:00Z",
                  completedAt: "2026-11-26T12:00:00Z",
                  attemptId: "000000000000000000000010",
                },
              ],
            },
          },
        },
        series: {
          summary:
            "Пример ответа (авторизованный пользователь без записи, сезон)",
          value: {
            ...ITEM_EXAMPLE_FIELDS,
            type: "series",
            title: { ru: "Орбита: сезон 1", en: "Orbit: Season 1" },
            details: {
              movie: null,
              series: {
                episodeCount: 10,
                releasedEpisodeCount: 6,
                episodeDuration: 42,
                lastReleasedEpisodeAt: "2026-11-25T12:00:00Z",
                nextEpisodeAt: "2026-12-02T12:00:00Z",
              },
              game: null,
            },
            aliases: ["Orbit S1"],
            viewer: null,
          },
        },
        game: {
          summary: "Пример ответа (гость, игра)",
          value: {
            ...ITEM_EXAMPLE_FIELDS,
            type: "game",
            title: { ru: "Орбита: экспедиция", en: "Orbit: Expedition" },
            media: { posterUrls: [], screenshotUrls: [], trailerUrls: [] },
            details: {
              movie: null,
              series: null,
              game: { mainStoryDuration: 720, fullCompletionDuration: 960 },
            },
            aliases: ["Project Expedition"],
          },
        },
      },
    },
    errors: [
      { status: 400, description: common.invalidRequest },
      { status: 401, description: common.unauthorized },
      { status: 404, description: item.notFound },
      {
        status: 429,
        description: common.rateLimitExceeded,
      },
      { status: 500, description: item.internalError },
    ],
  })
  getById(
    @Param("itemId", MongoObjectIdHandler) itemId: Types.ObjectId,
    @Cookies("__Host-accessToken") accessToken?: unknown,
  ) {
    return this.itemService.getById(itemId, accessToken)
  }
}

export { ItemController }
