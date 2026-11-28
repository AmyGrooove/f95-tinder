import { REGEX } from "@shared/static/REGEX"
import {
  BadRequestException,
  Body,
  Controller,
  Cookies,
  Delete,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from "@nestjs/common"
import { ApiBody, ApiConsumes, ApiCookieAuth, ApiParam } from "@nestjs/swagger"
import { CollectionPosterGuard } from "../guards/collectionPoster.guard"
import { ImageUpload } from "@infrastructure/storage/decorators/ImageUpload"
import { UploadedImage } from "@infrastructure/storage/decorators/UploadedImage"
import type { IStorageUploadResult } from "@infrastructure/storage/services/storageService"
import { Types } from "mongoose"

import { MongoObjectIdHandler } from "@infrastructure/database/services/mongoObjectIdHandler"
import {
  ApiEndpoint,
  SWAGGER_RESPONSE_HEADERS,
} from "@infrastructure/logger/decorators/ApiEndpoint"
import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { SWAGGER_REQUEST_ERRORS } from "@endpoints/shared/static/SWAGGER_REQUEST_ERRORS"

import {
  CollectionService,
  CreateCollectionBodyDto,
  UpdateCollectionBodyDto,
} from "@endpoints/collection/services/collectionService"

@Controller("collections")
class CollectionController {
  constructor(private readonly collectionService: CollectionService) {}

  @Post()
  @HttpCode(201)
  @Header("Cache-Control", "no-store")
  @ApiCookieAuth("accessCookie")
  @ApiConsumes("application/json")
  @ApiBody({
    type: CreateCollectionBodyDto,
    examples: {
      withBlocks: {
        summary: "Пример запроса",
        value: {
          title: { ru: "Орбита", en: "Orbit" },
          description: { ru: "Истории о космосе", en: "Stories about space" },
          type: "custom",
          blocks: [
            {
              type: "text",
              content: {
                ru: "Начните с первого фильма",
                en: "Start with the first film",
              },
              id: "000000000000000000000012",
            },
            {
              type: "group",
              title: { ru: "Фильмы", en: "Films" },
              description: { ru: "Научная фантастика", en: "Science fiction" },
              id: "000000000000000000000011",
            },
          ],
          items: [
            {
              itemId: "000000000000000000000002",
              groupId: "000000000000000000000011",
              position: 0,
              note: "Первый фильм цикла",
            },
          ],
        },
      },
    },
  })
  @ApiEndpoint({
    operationId: "CollectionController_create",
    tags: [SWAGGER_DICTIONARY.tags.collectionEditor],
    summary: SWAGGER_DICTIONARY.collection.create,
    description: SWAGGER_DICTIONARY.collection.createDescription,
    response: {
      status: 201,
      schema: {
        type: "object",
        required: ["collectionId"],
        properties: {
          collectionId: {
            type: "string",
            pattern: REGEX.MONGO_OBJECT_ID.source,
          },
        },
      },
      description: SWAGGER_DICTIONARY.collection.createResponse,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
      examples: {
        created: {
          summary: "Пример ответа",
          value: { collectionId: "507f1f77bcf86cd799439011" },
        },
      },
    },
    errors: [
      SWAGGER_REQUEST_ERRORS.bodyTooLarge,
      SWAGGER_REQUEST_ERRORS.unsupportedMediaType,
      { status: 400, description: SWAGGER_DICTIONARY.common.invalidRequest },
      { status: 401, description: SWAGGER_DICTIONARY.common.unauthorized },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      { status: 404, description: SWAGGER_DICTIONARY.collection.itemNotFound },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
    ],
  })
  create(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Body() body: CreateCollectionBodyDto,
  ) {
    return this.collectionService.create(accessToken, body)
  }

  @Patch(":collectionId")
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  @ApiCookieAuth("accessCookie")
  @ApiParam({
    name: "collectionId",
    type: String,
    description: SWAGGER_DICTIONARY.collection.id,
    schema: { type: "string", pattern: REGEX.MONGO_OBJECT_ID.source },
  })
  @ApiConsumes("application/json")
  @ApiBody({
    type: UpdateCollectionBodyDto,
    examples: {
      edit: {
        summary: "Пример запроса",
        value: {
          version: 3,
          title: { ru: "Орбита", en: "Orbit" },
          description: { ru: "Истории о космосе", en: "Stories about space" },
          type: "custom",
          media: [
            {
              src: "https://cdn.example.com/posters/orbit.webp",
              type: "poster",
              language: "en",
            },
          ],
          blocks: {
            add: [
              {
                type: "group",
                title: { ru: "Фильмы", en: "Films" },
                description: {
                  ru: "Научная фантастика",
                  en: "Science fiction",
                },
                id: "000000000000000000000011",
                beforeBlockId: "000000000000000000000015",
              },
              {
                type: "text",
                content: {
                  ru: "Начните с первого фильма",
                  en: "Start with the first film",
                },
                id: "000000000000000000000012",
                beforeBlockId: "000000000000000000000011",
              },
            ],
            update: [
              {
                id: "000000000000000000000015",
                title: { ru: "Фильмы", en: "Films" },
                description: {
                  ru: "Научная фантастика",
                  en: "Science fiction",
                },
              },
              {
                id: "000000000000000000000016",
                content: {
                  ru: "Начните с первого фильма",
                  en: "Start with the first film",
                },
              },
            ],
            move: [{ id: "000000000000000000000015", beforeBlockId: null }],
            remove: ["000000000000000000000017"],
          },
          items: {
            add: [
              {
                itemId: "000000000000000000000002",
                groupId: "000000000000000000000011",
                note: "Первый фильм цикла",
                beforeItemId: null,
              },
            ],
            update: [
              { itemId: "000000000000000000000003", note: "Продолжение" },
            ],
            move: [
              {
                itemId: "00000000000000000000000e",
                groupId: "000000000000000000000011",
                beforeItemId: "000000000000000000000002",
              },
            ],
            remove: ["00000000000000000000000f"],
          },
        },
      },
    },
  })
  @ApiEndpoint({
    operationId: "CollectionController_update",
    tags: [SWAGGER_DICTIONARY.tags.collectionEditor],
    summary: SWAGGER_DICTIONARY.collection.update,
    description: SWAGGER_DICTIONARY.collection.updateDescription,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.collection.updateResponse,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
    },
    errors: [
      SWAGGER_REQUEST_ERRORS.bodyTooLarge,
      SWAGGER_REQUEST_ERRORS.unsupportedMediaType,
      { status: 400, description: SWAGGER_DICTIONARY.common.invalidRequest },
      { status: 401, description: SWAGGER_DICTIONARY.common.unauthorized },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      {
        status: 404,
        description: SWAGGER_DICTIONARY.collection.updateNotFound,
      },
      {
        status: 409,
        description: SWAGGER_DICTIONARY.collection.versionConflict,
      },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
    ],
  })
  async update(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Param("collectionId", MongoObjectIdHandler) collectionId: Types.ObjectId,
    @Body() body: UpdateCollectionBodyDto,
  ) {
    await this.collectionService.update(accessToken, { id: collectionId, body })
  }

  @Put(":collectionId/poster")
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  @ApiCookieAuth("accessCookie")
  @UseGuards(CollectionPosterGuard)
  @ImageUpload("file", {
    path: (request) => {
      const { collectionId } = request.params as { collectionId: string }
      return `collections/${new Types.ObjectId(collectionId).toHexString()}/poster`
    },
  })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    required: true,
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["file"],
      properties: { file: { type: "string", format: "binary" } },
    },
    examples: {
      poster: {
        summary: "Пример запроса",
        value: { file: "orbit.webp" },
      },
    },
  })
  @ApiParam({
    name: "collectionId",
    type: String,
    description: SWAGGER_DICTIONARY.collection.id,
    schema: { type: "string", pattern: REGEX.MONGO_OBJECT_ID.source },
  })
  @ApiEndpoint({
    operationId: "CollectionController_replacePoster",
    tags: [SWAGGER_DICTIONARY.tags.collectionEditor],
    summary: SWAGGER_DICTIONARY.collection.replacePoster,
    description: SWAGGER_DICTIONARY.collection.replacePosterDescription,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.collection.replacePosterResponse,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
    },
    errors: [
      SWAGGER_REQUEST_ERRORS.unsupportedMediaType,
      { status: 400, description: SWAGGER_DICTIONARY.common.invalidRequest },
      { status: 401, description: SWAGGER_DICTIONARY.common.unauthorized },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      {
        status: 404,
        description: SWAGGER_DICTIONARY.collection.removeNotFound,
      },
      {
        status: 409,
        description: SWAGGER_DICTIONARY.collection.versionConflict,
      },
      {
        status: 413,
        description: SWAGGER_DICTIONARY.collection.posterTooLarge,
      },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
      {
        status: 503,
        description: SWAGGER_DICTIONARY.collection.posterStorageUnavailable,
      },
    ],
  })
  async replacePoster(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Param("collectionId", MongoObjectIdHandler) collectionId: Types.ObjectId,
    @UploadedImage("file") file: IStorageUploadResult,
    @Body() fields: Record<string, unknown>,
  ) {
    if (Object.keys(fields).length > 0) {
      throw new BadRequestException(SWAGGER_DICTIONARY.common.invalidRequest)
    }
    await this.collectionService.replacePoster(accessToken, {
      id: collectionId,
      upload: file,
    })
  }

  @Delete(":collectionId")
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  @ApiCookieAuth("accessCookie")
  @ApiParam({
    name: "collectionId",
    type: String,
    description: SWAGGER_DICTIONARY.collection.id,
    schema: { type: "string", pattern: REGEX.MONGO_OBJECT_ID.source },
  })
  @ApiEndpoint({
    operationId: "CollectionController_remove",
    tags: [SWAGGER_DICTIONARY.tags.collectionPage],
    summary: SWAGGER_DICTIONARY.collection.remove,
    description: SWAGGER_DICTIONARY.collection.removeDescription,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.collection.removed,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
    },
    errors: [
      { status: 400, description: SWAGGER_DICTIONARY.common.invalidRequest },
      { status: 401, description: SWAGGER_DICTIONARY.common.unauthorized },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      {
        status: 404,
        description: SWAGGER_DICTIONARY.collection.removeNotFound,
      },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
    ],
  })
  remove(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Param("collectionId", MongoObjectIdHandler) collectionId: Types.ObjectId,
  ) {
    return this.collectionService.remove(accessToken, collectionId)
  }
}

export { CollectionController }
